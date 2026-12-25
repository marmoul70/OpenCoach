"""Recherche globale : un mot ou une date cherché partout, rangé par catégorie.

Lecture seule, toujours filtrée par athlète. Les pages et l'aide sont cherchées
par l'écran (textes du frontend) ; le serveur cherche dans les données.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
from urllib.parse import quote
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session, load_only

from opencoach.database.models import AthleteProfile
from opencoach.database.models.activity import Activity
from opencoach.database.models.athlete_gear import AthleteGear
from opencoach.database.models.budget_entry import BudgetEntry
from opencoach.database.models.notification import Notification
from opencoach.database.models.nutrition_product import NutritionProduct
from opencoach.database.models.planned_route import PlannedRoute
from opencoach.database.models.race import Race
from opencoach.database.models.reminder import Reminder
from opencoach.database.models.shoe import Shoe
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.planning.sessions.library import build_session_library
from opencoach.search.matching import score, tokens

PARIS = ZoneInfo("Europe/Paris")
PER_CATEGORY = 6

# Mots ajoutés au texte cherché selon le sport (« trail », « vélo »…).
_SPORT_WORDS = (
    (("trail",), "trail course"),
    (("run", "course"), "course running footing"),
    (("ride", "bike", "cycl", "vélo", "velo"), "vélo cyclisme"),
    (("swim", "nata"), "natation nage"),
    (("strength", "renfo", "hybride", "weight", "muscu"), "renforcement musculation"),
    (("walk", "hik", "marche", "rando"), "marche randonnée"),
    (("yoga",), "yoga souplesse"),
)

CATEGORY_LABELS = {
    "activities": "Sorties",
    "sessions": "Séances",
    "races": "Courses",
    "routes": "Parcours",
    "equipment": "Matériel",
    "nutrition": "Nutrition",
    "reminders": "Rappels",
    "budget": "Dépenses",
    "notifications": "Notifications",
    "library": "Bibliothèque",
}


@dataclass(frozen=True, slots=True)
class SearchHit:
    title: str
    subtitle: str | None
    day: date | None
    path: str
    score: int


@dataclass(slots=True)
class SearchCategory:
    key: str
    label: str
    total: int = 0
    items: list[SearchHit] = field(default_factory=list)


def sport_words(sport_type: str) -> str:
    lowered = (sport_type or "").lower()
    return " ".join(words for keys, words in _SPORT_WORDS if any(key in lowered for key in keys))


def _day(value: datetime | None) -> date | None:
    if value is None:
        return None
    if value.tzinfo is not None:
        value = value.astimezone(PARIS)
    return value.date()


def _km(distance_m: float | None) -> str | None:
    if not distance_m:
        return None
    return f"{distance_m / 1000:.1f} km".replace(".", ",")


def _rank(category: SearchCategory, hits: list[SearchHit], limit: int) -> SearchCategory:
    # Les meilleurs d'abord ; à égalité, les plus récents.
    hits.sort(key=lambda hit: (-hit.score, -(hit.day.toordinal() if hit.day else 0)))
    category.total = len(hits)
    category.items = hits[:limit]
    return category


def global_search(
    db: Session,
    athlete_profile_id: UUID,
    query: str,
    *,
    today: date,
    limit: int = PER_CATEGORY,
) -> list[SearchCategory]:
    """Catégories qui ont au moins un résultat, dans l'ordre de `CATEGORY_LABELS`."""

    words = tokens(query)
    if not words or len(" ".join(words)) < 2:
        return []
    found: dict[str, list[SearchHit]] = {key: [] for key in CATEGORY_LABELS}

    def add(key: str, text: str, day: date | None, title: str, subtitle: str | None, path: str) -> None:
        value = score(words, text, day, today)
        if value:
            found[key].append(SearchHit(title, subtitle, day, path, value))

    activities = db.scalars(
        select(Activity)
        .options(load_only(
            Activity.provider, Activity.provider_activity_id, Activity.name, Activity.sport_type,
            Activity.start_at, Activity.start_at_local, Activity.distance_m, Activity.device_name,
        ))
        .where(Activity.athlete_profile_id == athlete_profile_id)
        .order_by(Activity.start_at.desc())
    ).all()
    for item in deduplicate_activities(activities):
        day = item.start_at_local.date() if item.start_at_local else _day(item.start_at)
        add(
            "activities", f"{item.name} {item.sport_type} {sport_words(item.sport_type)}", day,
            item.name, _km(item.distance_m), f"/activities/{item.provider}/{item.provider_activity_id}",
        )

    for item in db.scalars(select(TrainingSession).where(TrainingSession.athlete_profile_id == athlete_profile_id)):
        status = {"completed": "faite", "cancelled": "annulée", "missed": "non faite"}.get(item.status, "")
        add(
            "sessions", f"{item.title} {item.description or ''} {sport_words(item.sport_type)} {status}", item.date,
            item.title, f"{item.duration_minutes} min" + (f" · {status}" if status else ""), f"/training/{item.id}",
        )

    for item in db.scalars(select(Race).where(Race.athlete_profile_id == athlete_profile_id)):
        add(
            "races", f"{item.name} {item.location or ''} {item.race_type or ''} course", item.date,
            item.name, " · ".join(part for part in (item.location, _km(item.distance_km * 1000)) if part),
            f"/races/{item.id}",
        )

    for item in db.scalars(select(PlannedRoute).where(PlannedRoute.athlete_profile_id == athlete_profile_id)):
        add(
            "routes", f"{item.name} parcours gpx", _day(item.created_at),
            item.name, _km(item.distance_km * 1000), f"/navigation/{item.id}",
        )

    for item in db.scalars(select(Shoe).where(Shoe.athlete_profile_id == athlete_profile_id)):
        label = " ".join(part for part in (item.brand, item.model) if part)
        add("equipment", f"{label} chaussures paire {item.category or ''}", None, label,
            f"Chaussures · {round(item.distance_km)} km" + ("" if item.active else " · rangée"), "/equipment")
    for item in db.scalars(select(AthleteGear).where(AthleteGear.athlete_profile_id == athlete_profile_id)):
        label = " ".join(part for part in (item.brand, item.name) if part)
        add("equipment", f"{label} {item.category} {item.notes or ''}", None, label,
            "Matériel" + ("" if item.active else " · rangé"), "/equipment")

    for item in db.scalars(select(NutritionProduct).where(NutritionProduct.athlete_profile_id == athlete_profile_id)):
        label = " ".join(part for part in (item.brand, item.name) if part)
        add("nutrition", f"{label} {item.kind} {item.barcode or ''}", None, label,
            f"{round(item.carbohydrates_g)} g de glucides", "/nutrition")

    for item in db.scalars(select(Reminder).where(Reminder.athlete_profile_id == athlete_profile_id)):
        add("reminders", f"{item.title} {item.note or ''} rappel", item.remind_on, item.title,
            f"{item.remind_at.strftime('%H h %M')}", "/reminders")

    for item in db.scalars(select(BudgetEntry).where(BudgetEntry.athlete_profile_id == athlete_profile_id)):
        amount = None if item.amount_cents is None else f"{item.amount_cents / 100:.2f} €".replace(".", ",")
        add("budget", f"{item.label} {item.notes or ''} {item.category} achat dépense", item.purchased_on,
            item.label, amount, "/budget")

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is not None:
        notifications = db.scalars(
            select(Notification).where(Notification.user_id == profile.user_id)
            .order_by(Notification.created_at.desc()).limit(500)
        )
        for item in notifications:
            add("notifications", f"{item.title} {item.body}", _day(item.created_at), item.title,
                item.body[:90], item.url or "/notifications")

    for family in build_session_library():
        for session in family.sessions:
            text = f"{session.name} {family.title} {session.example} " + " ".join(
                exercise.name for exercise in session.exercises
            )
            add("library", text, None, session.name, family.title, f"/library?family={family.key}&session={quote(session.name)}")

    return [
        _rank(SearchCategory(key, label), found[key], limit)
        for key, label in CATEGORY_LABELS.items()
        if found[key]
    ]
