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
from opencoach.database.models.athlete_document import AthleteDocument
from opencoach.database.models.nutrition_product import NutritionProduct
from opencoach.database.models.planned_route import PlannedRoute
from opencoach.database.models.purchase_proof import PurchaseProof
from opencoach.database.models.race import Race
from opencoach.database.models.reminder import Reminder
from opencoach.database.models.shoe import Shoe
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.planning.pps import expires_on as pps_expires_on
from opencoach.planning.pps import readable_date
from opencoach.planning.sessions.library import build_session_library
from opencoach.search.matching import score, tokens
from opencoach.services.documents import read_fields
from opencoach.planning.sessions.exercises.catalog import ALIASES, EXERCISES

PARIS = ZoneInfo("Europe/Paris")
PER_CATEGORY = 6

# Mots ajoutés au texte cherché selon le sport (« trail », « vélo »…).
# Famille d'un sport, la première qui correspond (mêmes règles que les pastilles d'Activités,
# `FAMILY_PATTERNS` de `ActivityPage/sport.ts`) : « Entraînement hybride » contient « ride »
# mais reste du renforcement.
_SPORT_WORDS = (
    (("trail",), "trail course"),
    (("run", "course"), "course running footing"),
    (("weight", "renforcement", "strength", "hybrid", "workout", "cardio", "yoga", "musculation", "muscu",
      "renfo", "hiit"), "renforcement musculation cardio yoga souplesse hiit"),
    (("ride", "bike", "vélo", "velo", "cycl", "vtt", "gravel"), "vélo cyclisme vtt"),
    (("swim", "natation", "nage", "eau calme", "paddle", "kayak"), "natation nage eau"),
    (("walk", "marche", "hike", "rando"), "marche randonnée"),
)


CATEGORY_LABELS = {
    "documents": "Mes documents",
    "activities": "Sorties",
    "sessions": "Séances",
    "races": "Courses",
    "routes": "Parcours",
    "equipment": "Matériel",
    "nutrition": "Nutrition",
    "reminders": "Rappels",
    "budget": "Dépenses",
    "library": "Bibliothèque",
    "exercises": "Exercices",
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
    return next((words for keys, words in _SPORT_WORDS if any(key in lowered for key in keys)), "")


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


DOCUMENTS_PATH = "/profile/documents"

# Chaque document est toujours proposé (rempli ou non) : taper « pps » doit y mener.
_DOCUMENT_WORDS = {
    "identity": ("Pièce d'identité", "piece identite carte nationale cni passeport titre sejour papiers"),
    "licence": ("Licence", "licence ffa federation club numero"),
    "emergency": ("Personne à prévenir", "personne prevenir urgence contact telephone groupe sanguin allergies traitement"),
}


def _add_documents(db: Session, athlete_profile_id: UUID, add) -> None:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is not None:
        if profile.pps_issued_on is not None:
            subtitle = f"Valable jusqu'au {readable_date(pps_expires_on(profile.pps_issued_on))}"
        else:
            subtitle = "À ajouter"
        add("documents", f"PPS pass prevention sante ffa certificat medical inscription {profile.pps_number or ''}",
            None, "PPS (Pass Prévention Santé)", subtitle, DOCUMENTS_PATH)
    stored = {
        item.kind: item
        for item in db.scalars(select(AthleteDocument).where(AthleteDocument.athlete_profile_id == athlete_profile_id))
    }
    for kind, (label, words) in _DOCUMENT_WORDS.items():
        document = stored.get(kind)
        values = ""
        if document is not None:
            try:
                values = " ".join(str(value) for value in read_fields(document).values())
            except Exception:  # noqa: BLE001 - un document illisible reste trouvable par son nom
                values = ""
        if document is None:
            subtitle = "À remplir"
        elif document.expires_on is not None:
            subtitle = f"Valable jusqu'au {readable_date(document.expires_on)}"
        else:
            subtitle = "Renseigné"
        add("documents", f"{label} {words} {values}", None, label, subtitle, DOCUMENTS_PATH)
    proofs = db.execute(
        select(PurchaseProof.label, PurchaseProof.file_name, PurchaseProof.purchased_on, PurchaseProof.uploaded_at)
        .where(PurchaseProof.athlete_profile_id == athlete_profile_id)
    ).all()
    for proof in proofs:
        day = proof.purchased_on or _day(proof.uploaded_at)
        add("documents", f"facture preuve achat ticket garantie {proof.label} {proof.file_name}", day,
            f"Facture : {proof.label}", "Matériel", DOCUMENTS_PATH)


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
        value = score(words, text, day, today, title=title)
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

    _add_documents(db, athlete_profile_id, add)

    for family in build_session_library():
        for session in family.sessions:
            text = f"{session.name} {family.title} {session.example} " + " ".join(
                exercise.name for exercise in session.exercises
            )
            add("library", text, None, session.name, family.title, f"/library?family={family.key}&session={quote(session.name)}")

    for exercise in EXERCISES:
        names = " ".join(ALIASES.get(exercise.name, ()))
        add("exercises", f"{exercise.name} {names}", None, exercise.name, "Exercice",
            f"/library?view=exercises&exercise={quote(exercise.name)}")

    return [
        _rank(SearchCategory(key, label), found[key], limit)
        for key, label in CATEGORY_LABELS.items()
        if found[key]
    ]
