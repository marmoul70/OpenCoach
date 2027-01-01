"""« Il te manque une étape » : un seul message à un nouvel athlète resté en route.

Compte créé depuis deux jours à deux semaines, dont le profil, la montre ou le
programme manque encore : un message, une seule fois, qui nomme la prochaine
étape et y mène. Ensuite, plus rien : la carte « Pour bien démarrer » reste sur
Aujourd'hui.

Porté par la tâche planifiée des 15 minutes. Règles déterministes.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
NUDGE_KIND = "getting_started"
MIN_AGE = timedelta(days=2)
MAX_AGE = timedelta(days=14)
_WINDOW_START = time(10, 0)
_WINDOW_END = time(19, 0)


@dataclass(frozen=True, slots=True)
class Nudge:
    title: str
    body: str
    url: str


def build_nudge(*, profile_ready: bool, watch_linked: bool, has_programme: bool) -> Nudge | None:
    """La première étape qui manque ; None si tout est en place."""

    missing = sum(not done for done in (profile_ready, watch_linked, has_programme))
    if missing == 0:
        return None
    title = "Plus qu'une étape" if missing == 1 else f"Encore {missing} étapes pour bien démarrer"
    if not profile_ready:
        return Nudge(
            title,
            "Commence par ton premier réglage : cinq questions, et ce que tu ne connais pas est estimé. "
            "Le coach s'en sert pour préparer tes semaines.",
            "/",
        )
    if not watch_linked:
        return Nudge(
            title,
            "Relie ta montre : COROS, ou une autre marque par Intervals.icu. Tes sorties et tes nuits "
            "arriveront toutes seules.",
            "/settings?section=coros",
        )
    return Nudge(
        title,
        "Ton profil et ta montre sont prêts. Il ne te reste qu'à créer ton programme, d'un seul bouton.",
        "/training",
    )


def send_newcomer_nudges(db: Session, *, now: datetime | None = None) -> int:
    """Envoie les messages dus ; renvoie le nombre d'envois."""

    from opencoach.coaching.programme import missing_profile_settings
    from opencoach.database.models import (
        AthleteProfile,
        IntegrationConnection,
        User,
        WeeklyTrainingPlan,
    )
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    utc_now = current.astimezone(timezone.utc).replace(tzinfo=None)
    rows = db.execute(
        select(User, AthleteProfile)
        .join(AthleteProfile, AthleteProfile.user_id == User.id)
        .where(
            User.active.is_(True),
            User.setup_nudge_sent_on.is_(None),
            User.created_at <= utc_now - MIN_AGE,
            User.created_at >= utc_now - MAX_AGE,
        )
    ).all()
    sent = 0
    for user, profile in rows:
        linked = db.scalar(
            select(IntegrationConnection.id)
            .where(
                IntegrationConnection.athlete_profile_id == profile.id,
                IntegrationConnection.provider.in_(("coros", "intervals")),
                IntegrationConnection.enabled.is_(True),
                IntegrationConnection.encrypted_secret.is_not(None),
            )
            .limit(1)
        )
        programme = db.scalar(
            select(WeeklyTrainingPlan.id).where(WeeklyTrainingPlan.athlete_profile_id == profile.id).limit(1)
        )
        nudge = build_nudge(
            profile_ready=not missing_profile_settings(profile),
            watch_linked=linked is not None,
            has_programme=programme is not None,
        )
        if nudge is None or not notification_enabled(db, user.id, NUDGE_KIND):
            continue
        # Noté avant l'envoi : jamais deux fois.
        user.setup_nudge_sent_on = local_now.date()
        db.commit()
        PushNotificationService(db).send_training_reminder(
            user_id=user.id, title=nudge.title, body=nudge.body, url=nudge.url, kind=NUDGE_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_newcomer_nudges_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_newcomer_nudges(db)
        if sent:
            print(f"[INFO] Coups de pouce aux nouveaux envoyés ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Coups de pouce aux nouveaux impossibles : {exc}")
