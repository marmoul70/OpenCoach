"""Rappel d'association d'une sortie synchronisée à sa séance prévue.

Rien n'est associé automatiquement : l'athlète garde la main. Après
une synchronisation, chaque nouvelle activité non associée qui
ressemble à une séance prévue proche (même type d'effort, au plus
deux jours d'écart) déclenche une notification qui ouvre la séance.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.database.models.activity import Activity as ActivityModel
from opencoach.database.models.training_session import (
    TrainingSession as TrainingSessionModel,
)
from opencoach.equipment.activity_classification import (
    ActivityEquipmentCategory,
    classify_activity,
)
from opencoach.database.repositories.sql_activity import SqlActivityRepository

_WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)
_STRENGTH_SESSION_TYPES = frozenset({"strength_lower_body", "strength_core"})
_IGNORED_SESSION_TYPES = frozenset({"rest", "supplementary"})
_STRENGTH_SPORTS = frozenset(
    {
        "Renforcement musculaire",
        "WeightTraining",
        "Workout",
        "Entraînement hybride",
        "COROS (1200)",
    }
)
# Une séance peut être faite avec un peu de retard, ou un jour en avance.
_DAYS_LATE = 2
_DAYS_EARLY = 1


@dataclass(frozen=True, slots=True)
class LinkCandidateActivity:
    id: UUID
    day: date
    kind: str  # "running" ou "strength"
    label: str
    distance_km: float | None


@dataclass(frozen=True, slots=True)
class LinkCandidateSession:
    id: UUID
    day: date
    type: str
    title: str


@dataclass(frozen=True, slots=True)
class ActivityLinkReminder:
    session_id: UUID
    activity_id: UUID
    title: str
    body: str
    url: str


def build_activity_link_reminders(
    activities: list[LinkCandidateActivity],
    sessions: list[LinkCandidateSession],
) -> list[ActivityLinkReminder]:
    """Une notification au plus par séance, pour la sortie la plus proche."""

    reminders: list[ActivityLinkReminder] = []
    used_sessions: set[UUID] = set()
    for activity in sorted(activities, key=lambda item: item.day):
        candidates = [
            session
            for session in sessions
            if session.id not in used_sessions
            and _session_kind(session) == activity.kind
            and -_DAYS_EARLY <= (activity.day - session.day).days <= _DAYS_LATE
        ]
        if not candidates:
            continue
        session = min(
            candidates,
            key=lambda item: (abs((activity.day - item.day).days), item.day),
        )
        used_sessions.add(session.id)
        reminders.append(_reminder(activity, session))
    return reminders


def _session_kind(session: LinkCandidateSession) -> str:
    return "strength" if session.type in _STRENGTH_SESSION_TYPES else "running"


def _reminder(
    activity: LinkCandidateActivity,
    session: LinkCandidateSession,
) -> ActivityLinkReminder:
    distance = (
        f" ({activity.distance_km:.1f} km)".replace(".", ",")
        if activity.distance_km
        else ""
    )
    same_day = activity.day == session.day
    session_day = "du même jour" if same_day else f"de {_format_day(session.day)}"
    return ActivityLinkReminder(
        session_id=session.id,
        activity_id=activity.id,
        title="Nouvelle sortie synchronisée",
        body=(
            f"{activity.label} du {_format_day(activity.day)}{distance}. "
            f"Pense à l'associer à « {session.title} » {session_day} "
            "si c'est bien elle."
        ),
        url=f"/training?session={session.id}&date={session.day.isoformat()}",
    )


def _format_day(day: date) -> str:
    return f"{_WEEKDAYS[day.weekday()]} {day.day} {_MONTHS[day.month - 1]}"


def load_activity_link_reminders(
    db: Session,
    athlete_profile_id: UUID,
    *,
    imported_since: datetime,
) -> list[ActivityLinkReminder]:
    """Rappels pour les activités importées depuis ``imported_since``."""

    since = imported_since.replace(tzinfo=None) if imported_since.tzinfo else imported_since
    linked_ids = select(TrainingSessionModel.activity_id).where(
        TrainingSessionModel.athlete_profile_id == athlete_profile_id,
        TrainingSessionModel.activity_id.is_not(None),
    )
    new_activities = db.scalars(
        select(ActivityModel).where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.created_at >= since,
            ActivityModel.id.not_in(linked_ids),
        )
    ).all()
    activities = [
        candidate
        for candidate in (
            _to_candidate_activity(item) for item in deduplicate_activities(new_activities)
        )
        if candidate is not None
    ]
    if not activities:
        return []

    first_day = min(item.day for item in activities)
    last_day = max(item.day for item in activities)

    sessions = [
        LinkCandidateSession(
            id=session.id,
            day=session.date,
            type=session.type,
            title=session.title,
        )
        for session in db.scalars(
            select(TrainingSessionModel).where(
                TrainingSessionModel.athlete_profile_id == athlete_profile_id,
                TrainingSessionModel.status == "planned",
                TrainingSessionModel.activity_id.is_(None),
                TrainingSessionModel.type.not_in(_IGNORED_SESSION_TYPES),
                TrainingSessionModel.date >= first_day - timedelta(days=_DAYS_LATE),
                TrainingSessionModel.date <= last_day + timedelta(days=_DAYS_EARLY),
            )
        )
    ]
    return build_activity_link_reminders(activities, sessions)


def _to_candidate_activity(activity: ActivityModel) -> LinkCandidateActivity | None:
    if activity.sport_type in _STRENGTH_SPORTS:
        kind = "strength"
    elif classify_activity(SqlActivityRepository._to_domain(activity)) in {
        ActivityEquipmentCategory.ROAD_RUNNING,
        ActivityEquipmentCategory.TRAIL_RUNNING,
    }:
        kind = "running"
    else:
        return None
    start = activity.start_at_local or activity.start_at
    label = "Trail" if activity.sport_type in {"Trail", "TrailRun"} else (
        "Renforcement" if kind == "strength" else "Course"
    )
    return LinkCandidateActivity(
        id=activity.id,
        day=start.date(),
        kind=kind,
        label=label,
        distance_km=(activity.distance_m / 1000) if activity.distance_m and kind == "running" else None,
    )


def send_activity_link_reminders(
    db: Session,
    athlete_profile_id: UUID,
    *,
    imported_since: datetime,
) -> int:
    """Envoie les rappels (centre de notifications + push). Retourne leur nombre."""

    from opencoach.database.models import AthleteProfile
    from opencoach.services.push_notification import PushNotificationService

    reminders = load_activity_link_reminders(
        db,
        athlete_profile_id,
        imported_since=imported_since,
    )
    if not reminders:
        return 0
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or profile.user_id is None:
        return 0
    push = PushNotificationService(db)
    for reminder in reminders:
        push.send_training_reminder(
            user_id=profile.user_id,
            title=reminder.title,
            body=reminder.body,
            url=reminder.url,
            kind="activity_link",
        )
    db.commit()
    return len(reminders)
