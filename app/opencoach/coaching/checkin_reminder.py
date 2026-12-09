"""Rappel de check-in du matin, seulement quand il peut changer la séance.

Conditions, toutes requises :
- une séance exigeante est prévue aujourd'hui (pas un footing facile) ;
- la récupération de la nuit montre au moins un signal d'alerte
  (VFC basse, FC repos élevée, sommeil court ou de mauvaise qualité) ;
- l'athlète n'a pas encore rempli son check-in du jour ;
- aucun rappel de ce type n'a déjà été envoyé aujourd'hui.

Le ressenti déclaré permet alors au coach de proposer d'alléger la
séance ; la décision reste à l'athlète.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

CHECKIN_REMINDER_TITLE = "Comment tu te sens ?"
CHECKIN_REMINDER_URL = "/feeling"
_DEDUP_WINDOW = timedelta(hours=12)

# Séances sans enjeu d'intensité : pas besoin de déranger l'athlète.
_UNDEMANDING_TYPES = frozenset(
    {
        "rest",
        "supplementary",
        "recovery",
        "aerobic_easy",
        "strength_core",
        "pre_race_activation",
    }
)
_RECOVERY_METRICS = {
    "hrv": "ta VFC est basse",
    "resting_hr": "ta FC de repos est élevée",
    "sleep_duration": "ta nuit a été courte",
    "sleep_score": "ton sommeil a été de mauvaise qualité",
}


@dataclass(frozen=True, slots=True)
class ReminderSignal:
    metric: str
    level: str


@dataclass(frozen=True, slots=True)
class ReminderSession:
    title: str
    type: str
    status: str


@dataclass(frozen=True, slots=True)
class CheckInReminder:
    title: str
    body: str
    url: str


def build_checkin_reminder(
    *,
    signals: tuple[ReminderSignal, ...],
    sessions: tuple[ReminderSession, ...],
    has_checkin: bool,
) -> CheckInReminder | None:
    if has_checkin:
        return None
    demanding = [
        session
        for session in sessions
        if session.status == "planned" and session.type not in _UNDEMANDING_TYPES
    ]
    if not demanding:
        return None
    alerts = [
        _RECOVERY_METRICS[signal.metric]
        for signal in signals
        if signal.metric in _RECOVERY_METRICS
        and signal.level in {"warning", "critical"}
    ]
    if not alerts:
        return None
    reason = _join(alerts)
    return CheckInReminder(
        title=CHECKIN_REMINDER_TITLE,
        body=(
            f"Ce matin, {reason}, et « {demanding[0].title} » est prévue. "
            "Dis au coach comment tu te sens : il pourra te proposer "
            "d'alléger la séance."
        ),
        url=CHECKIN_REMINDER_URL,
    )


def _join(items: list[str]) -> str:
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " et " + items[-1]


def send_checkin_reminder_if_needed(
    db: Session,
    *,
    athlete_profile_id: UUID,
    user_id: UUID,
    today: date,
) -> bool:
    """Envoie le rappel si les conditions sont réunies. Ne lève pas
    si l'état de forme est incalculable : aucun rappel dans ce cas."""

    from opencoach.database.models import Notification, TrainingSession
    from opencoach.database.repositories import SqlWellnessRepository
    from opencoach.database.repositories.sql_daily_checkin import (
        SqlDailyCheckInRepository,
    )
    from opencoach.readiness.service import (
        ReadinessDataUnavailableError,
        ReadinessService,
    )
    from opencoach.services.push_notification import PushNotificationService

    # Le rappel ne part qu'entre 8 h et 10 h : 12 heures de recul
    # suffisent à n'en envoyer qu'un par jour (horodatage UTC).
    recent = datetime.now(timezone.utc).replace(tzinfo=None) - _DEDUP_WINDOW
    already_sent = db.scalar(
        select(Notification.id).where(
            Notification.user_id == user_id,
            Notification.title == CHECKIN_REMINDER_TITLE,
            Notification.created_at >= recent,
        )
    )
    if already_sent is not None:
        return False

    has_checkin = (
        SqlDailyCheckInRepository(db).get_for_date(athlete_profile_id, today)
        is not None
    )
    if has_checkin:
        return False

    try:
        assessment = ReadinessService(SqlWellnessRepository(db)).calculate(
            athlete_profile_id,
            today,
        )
    except ReadinessDataUnavailableError:
        return False
    # Des mesures trop anciennes ne disent rien de la nuit passée.
    if assessment.data_age_days > 1:
        return False

    sessions = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date == today,
        )
    ).all()
    reminder = build_checkin_reminder(
        signals=tuple(
            ReminderSignal(metric=signal.metric, level=signal.level)
            for signal in assessment.readiness.signals
        ),
        sessions=tuple(
            ReminderSession(title=s.title, type=s.type, status=s.status)
            for s in sessions
        ),
        has_checkin=False,
    )
    if reminder is None:
        return False
    PushNotificationService(db).send_training_reminder(
        user_id=user_id,
        title=reminder.title,
        body=reminder.body,
        url=reminder.url,
        kind="checkin",
    )
    db.commit()
    return True
