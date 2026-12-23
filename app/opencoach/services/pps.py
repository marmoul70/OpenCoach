"""PPS de l'athlète : lecture, enregistrement et alertes.

Notification type ``pps`` (« PPS »), portée par la tâche des 15 minutes, entre
9 h et 20 h (heure de Paris) : un mois puis une semaine avant la fin, à
l'expiration, et quand une course inscrite tombe après la fin du PPS. Chaque
message ne part qu'une fois (``athlete_profiles.pps_alerts_sent``).
"""

from __future__ import annotations

from datetime import date, datetime, time, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.planning.pps import PpsState, UpcomingRace, pps_alert, pps_state

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
PPS_KIND = "pps"
PPS_URL_IN_APP = "/profile/documents"
_WINDOW_START = time(9, 0)
_WINDOW_END = time(20, 0)


def upcoming_races(db: Session, athlete_profile_id: UUID, today: date) -> list[UpcomingRace]:
    from opencoach.database.models import Race

    rows = db.execute(
        select(Race.id, Race.name, Race.date).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status == "planned",
            Race.date >= today,
        )
    ).all()
    return [UpcomingRace(id=str(row.id), name=row.name, date=row.date) for row in rows]


def state_for(db: Session, profile, today: date) -> PpsState | None:
    if profile.pps_issued_on is None:
        return None
    return pps_state(profile.pps_issued_on, today, upcoming_races(db, profile.id, today))


def paris_today(now: datetime | None = None) -> date:
    return (now or datetime.now(timezone.utc)).astimezone(ATHLETE_TIMEZONE).date()


def send_pps_alerts(db: Session, *, now: datetime | None = None) -> int:
    """Envoie les alertes PPS dues ; renvoie le nombre d'envois."""

    from opencoach.database.models import AthleteProfile
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    today = local_now.date()
    sent = 0
    profiles = db.scalars(
        select(AthleteProfile).where(
            AthleteProfile.user_id.is_not(None),
            AthleteProfile.pps_issued_on.is_not(None),
        )
    ).all()
    for profile in profiles:
        state = state_for(db, profile, today)
        if state is None:
            continue
        already = set(profile.pps_alerts_sent or [])
        alert = pps_alert(state, today, already)
        if alert is None or not notification_enabled(db, profile.user_id, PPS_KIND):
            continue
        # Noté avant l'envoi : jamais deux fois le même message.
        profile.pps_alerts_sent = sorted(already | {alert.key})
        db.commit()
        PushNotificationService(db).send_training_reminder(
            user_id=profile.user_id,
            title=alert.title,
            body=alert.body,
            url=PPS_URL_IN_APP,
            kind=PPS_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_pps_alerts_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_pps_alerts(db)
        if sent:
            print(f"[INFO] Alertes PPS envoyées ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Alertes PPS impossibles : {exc}")
