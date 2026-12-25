"""Envoi de la notification du matin (une fois par jour et par athlète)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.planning.holidays import holiday_name
from opencoach.services.weather_position import weather_position
from opencoach.coaching.morning_briefing import (
    MORNING_TITLE_PREFIX,
    build_morning_briefing,
)


# La collecte du matin tient entre 8 h et 10 h : 12 heures de recul
# suffisent à n'envoyer qu'une notification par jour (horodatage UTC).
_DEDUP_WINDOW = timedelta(hours=12)


def morning_briefing_already_sent(db: Session, *, user_id: UUID) -> bool:
    from opencoach.database.models import Notification

    recent = datetime.now(timezone.utc).replace(tzinfo=None) - _DEDUP_WINDOW
    return (
        db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.category == "training",
                Notification.title.startswith(MORNING_TITLE_PREFIX),
                Notification.created_at >= recent,
            )
        )
        is not None
    )


def _today_response(db: Session, athlete_profile_id: UUID):
    """Même calcul que l'écran Coach (`GET /api/coach/today`)."""

    from opencoach.api.coach import get_today_coach_decision
    from opencoach.api.coaching.dependencies import (
        get_coach_decision_service,
        get_coach_weekly_assessment_service,
        get_training_history_snapshot_service,
        get_weekly_load_projection_service,
    )
    from opencoach.api.readiness import get_readiness_service
    from opencoach.api.training_stats import get_training_stats_service

    return get_today_coach_decision(
        athlete_profile_id=athlete_profile_id,
        service=get_coach_decision_service(
            db=db,
            readiness_service=get_readiness_service(db=db),
        ),
        weekly_assessment_service=get_coach_weekly_assessment_service(
            weekly_load_projection_service=get_weekly_load_projection_service(db=db),
            training_history_service=get_training_history_snapshot_service(
                db=db,
                training_stats_service=get_training_stats_service(db=db),
            ),
        ),
        db=db,
    )


def _weather_hours(profile, today: date):
    from opencoach.integrations.open_meteo.client import (
        OpenMeteoClient,
        OpenMeteoError,
    )

    position = weather_position(profile)
    if position is None:
        return ()
    try:
        forecast = OpenMeteoClient().fetch_forecast(
            latitude=position[0],
            longitude=position[1],
        )
    except OpenMeteoError as exc:
        print(f"[AVERTISSEMENT] Météo indisponible : {exc}")
        return ()
    return tuple(hour for hour in forecast.hourly if hour.time.date() == today)


def _checkin_hint(db: Session, athlete_profile_id: UUID, today: date, response) -> bool:
    """Même règle que le rappel de check-in : séance exigeante + nuit difficile."""

    from opencoach.coaching.checkin_reminder import (
        ReminderSession,
        ReminderSignal,
        build_checkin_reminder,
    )
    from opencoach.database.repositories.sql_daily_checkin import (
        SqlDailyCheckInRepository,
    )

    if response is None or response.readiness.data_age_days > 1:
        return False
    has_checkin = (
        SqlDailyCheckInRepository(db).get_for_date(athlete_profile_id, today)
        is not None
    )
    return (
        build_checkin_reminder(
            signals=tuple(
                ReminderSignal(metric=signal.metric, level=signal.level)
                for signal in response.readiness.signals
            ),
            sessions=tuple(
                ReminderSession(
                    title=item.session.title,
                    type=item.session.type,
                    status=item.session.status,
                )
                for item in response.session_decisions
                if item.session is not None
            ),
            has_checkin=has_checkin,
        )
        is not None
    )


def _return_status(
    db: Session,
    athlete_profile_id: UUID,
    today: date,
) -> tuple[str | None, str | None]:
    """Titre et état de l'arrêt ou de la reprise en cours."""

    from opencoach.coaching.return_to_training_plan import build_return_plan
    from opencoach.services.return_to_training import find_current_episode

    found = find_current_episode(db, athlete_profile_id=athlete_profile_id, today=today)
    if found is None:
        return None, None
    plan = build_return_plan(*found, today=today, usual_weekly_minutes=None)
    if plan.status == "completed":
        return None, None
    return plan.headline, plan.status


def _night_remark(db: Session, athlete_profile_id: UUID, today: date) -> str | None:
    """Remarque sur les phases de la nuit (COROS) ; jamais bloquant."""

    from opencoach.services.sleep_stages import sleep_stages

    try:
        night = sleep_stages(db, athlete_profile_id, today, today=today)
    except Exception as error:  # noqa: BLE001 - le briefing part quand même
        print(f"[INFO] Phases du sommeil indisponibles : {error}")
        return None
    return (night or {}).get("remark")


def send_morning_briefing(
    db: Session,
    *,
    athlete_profile_id: UUID,
    user_id: UUID,
    today: date,
    now: datetime,
    night_data_available: bool,
    final_attempt: bool,
) -> str:
    """Envoie la notification si c'est le moment.

    Retourne « sent », « already_sent », « waiting » (mesures de la nuit
    pas encore arrivées) ou « failed ».
    """

    from fastapi import HTTPException

    from opencoach.database.models import AthleteProfile
    from opencoach.services.push_notification import PushNotificationService

    from opencoach.services.notification_preferences import notification_enabled

    if not notification_enabled(db, user_id, "morning_briefing"):
        return "disabled"
    if morning_briefing_already_sent(db, user_id=user_id):
        return "already_sent"
    if not night_data_available and not final_attempt:
        return "waiting"

    try:
        response = _today_response(db, athlete_profile_id)
    except HTTPException as exc:
        # Pas de mesure de forme exploitable : message réduit.
        print(f"[INFO] Forme du jour indisponible : {exc.detail}")
        response = None

    return_headline, return_status = _return_status(db, athlete_profile_id, today)
    briefing_lines = tuple(response.briefing) if response is not None else ()
    if return_status == "stopped":
        # L'arrêt est déjà annoncé : pas de seconde ligne « maladie déclarée ».
        briefing_lines = tuple(
            line for line in briefing_lines if not line.startswith("Ressenti")
        )

    briefing = build_morning_briefing(
        score=response.readiness.score if response is not None else None,
        briefing_lines=briefing_lines,
        weather_hours=_weather_hours(db.get(AthleteProfile, athlete_profile_id), today),
        current_hour=now.hour,
        checkin_hint=_checkin_hint(db, athlete_profile_id, today, response),
        night_missing=not night_data_available,
        return_headline=return_headline,
        rest_day=return_status != "stopped" and response is not None and not any(
            item.session is not None for item in response.session_decisions
        ),
        night_remark=_night_remark(db, athlete_profile_id, today),
        holiday=holiday_name(today),
    )
    report = PushNotificationService(db).send_training_reminder(
        user_id=user_id,
        title=briefing.title,
        body=briefing.body,
        url=briefing.url,
        kind="morning_briefing",
    )
    print(
        f"[INFO] Notification du matin : {report.sent} appareil(s), "
        f"{report.failed} refus."
    )
    return "sent"
