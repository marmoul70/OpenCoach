"""Envoie les rappels des séances prévues le lendemain."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select

from opencoach.coaching.personal_advice import work_pace_range
from opencoach.coaching.weather_pace import heat_window, reminder_heat_note
from opencoach.planning.sessions.watch_guidance import PACE_GUIDED_SESSION_TYPES
from opencoach.services.weather_position import weather_position
from opencoach.api.coros import (
    CorosWorkoutPushRequest,
    push_training_session_to_coros,
)
from opencoach.coaching.tomorrow_session_reminder import (
    build_tomorrow_session_reminder,
)
from opencoach.database.models import (
    AthleteProfile,
    IntegrationConnection,
    User,
)
from opencoach.database.repositories.sql_training_session import (
    SqlTrainingSessionRepository,
)
from opencoach.database.session import SessionLocal
from opencoach.integrations.open_meteo.client import (
    OpenMeteoClient,
    OpenMeteoError,
)
from opencoach.services.push_notification import (
    PushNotificationService,
)
from opencoach.weather.training_advisory import (
    build_training_weather_advice,
)


def _load_active_profiles(
    database,
) -> list[AthleteProfile]:
    """Charge les profils appartenant aux utilisateurs actifs."""

    statement = (
        select(AthleteProfile)
        .join(
            AthleteProfile.user
        )
        .where(
            User.active.is_(True)
        )
        .order_by(
            AthleteProfile.id.asc()
        )
    )

    return list(
        database.scalars(
            statement
        )
    )


def _weather(
    profile: AthleteProfile,
    *,
    target_date: date,
):
    """Conseil météo et prévisions (pour les heures chaudes) en un seul appel."""
    position = weather_position(profile)
    if position is None:
        print(
            "[INFO] Localisation absente : "
            "rappel envoyé sans météo."
        )

        return None, None

    try:
        forecast = (
            OpenMeteoClient()
            .fetch_forecast(
                latitude=position[0],
                longitude=position[1],
            )
        )

    except OpenMeteoError as exc:
        print(
            "[AVERTISSEMENT] "
            "Météo indisponible : "
            f"{exc}"
        )

        return None, None

    return (
        build_training_weather_advice(
            forecast,
            target_date=target_date,
        ),
        forecast,
    )


def _heat_note(training_session, forecast, target_date: date) -> str | None:
    """« Demain chaud… pense à alléger la séance » pour une séance d'allure."""

    if forecast is None:
        return None
    hours = [
        (hour.time.hour, hour.temperature)
        for hour in forecast.hourly
        if hour.time.date() == target_date
    ]
    return reminder_heat_note(
        session_type=training_session.type,
        has_paces=work_pace_range(training_session) is not None,
        window=heat_window(hours),
        pace_guided_types=PACE_GUIDED_SESSION_TYPES,
    )


def _sync_session_to_coros(
    database,
    *,
    athlete_profile_id: UUID,
    session_id: UUID,
) -> str | None:
    """Synchronise la séance via le même flux sécurisé que l'envoi manuel.

    Aucun envoi n'est tenté si COROS n'est pas activé pour le profil.
    Les états incertains restent protégés par les contrôles de l'API : le
    rappel ne confirme jamais une création COROS dont le résultat est ambigu.
    """
    connection = database.scalar(
        select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == athlete_profile_id,
            IntegrationConnection.provider == "coros",
        )
    )
    if connection is None or not connection.enabled:
        return None

    text = _push_session(database, athlete_profile_id=athlete_profile_id, session_id=session_id)
    # Le parcours part même si la séance n'a pas pu partir (renforcement refusé…).
    route_message = _send_session_route(database, athlete_profile_id=athlete_profile_id, session_id=session_id)
    return f"{text} {route_message}" if route_message else text


def _sync_day_to_intervals(database, *, athlete_profile_id: UUID, day: date) -> None:
    """Envoie à Intervals.icu les séances d'un jour, la veille, comme pour COROS.

    Sans Intervals.icu activé, rien n'est tenté. Une panne d'Intervals
    n'empêche jamais le rappel de partir.
    """

    from opencoach.api.coaching.dependencies import build_intervals_workout_sync_service

    try:
        service = build_intervals_workout_sync_service(
            db=database,
            training_session_repository=SqlTrainingSessionRepository(database),
        )
        if not service.is_connected(athlete_profile_id):
            return
        service.sync_period(athlete_profile_id=athlete_profile_id, start_date=day, end_date=day)
    except Exception as exc:  # noqa: BLE001 - le rappel part quand même
        print(f"[AVERTISSEMENT] Envoi à Intervals.icu impossible pour le {day.isoformat()} : {exc}")


def _push_session(database, *, athlete_profile_id: UUID, session_id: UUID) -> str:
    try:
        result = push_training_session_to_coros(
            session_id=session_id,
            payload=CorosWorkoutPushRequest(),
            athlete_profile_id=athlete_profile_id,
            db=database,
        )
    except HTTPException as exc:
        detail = exc.detail
        if isinstance(detail, str) and detail.strip():
            return f"Synchronisation COROS non effectuée : {detail.strip()}"
        return (
            "Synchronisation COROS non effectuée : "
            f"erreur HTTP {exc.status_code}."
        )
    except Exception as exc:
        # La notification de rappel doit rester envoyée même si COROS est
        # indisponible. Le détail est journalisé sans exposer de secret.
        print(
            "[AVERTISSEMENT] Synchronisation COROS impossible "
            f"pour la séance {session_id} : {exc}"
        )
        return (
            "Synchronisation COROS indisponible. "
            "Consulte OpenCoach avant ta séance."
        )

    message = result.get("message") if isinstance(result, dict) else None
    if isinstance(message, str) and message.strip():
        text = f"COROS : {message.strip()}"
    elif isinstance(result, dict) and result.get("status") == "synced":
        text = "COROS : séance synchronisée."
    else:
        text = "Synchronisation COROS non confirmée."
    return text


def _send_session_route(database, *, athlete_profile_id: UUID, session_id: UUID) -> str | None:
    """Parcours associé à la séance, rangé dans COROS la veille."""

    from opencoach.services.session_route import send_session_route

    try:
        return send_session_route(database, athlete_profile_id, session_id)
    except Exception as exc:  # noqa: BLE001 - le rappel part quand même
        database.rollback()
        print(f"[AVERTISSEMENT] Parcours de la séance {session_id} non envoyé à COROS : {exc}")
        return None


def main() -> int:
    tomorrow = (
        date.today()
        + timedelta(
            days=1,
        )
    )

    total_sent = 0
    total_failed = 0
    total_removed = 0
    profile_failures = 0

    with SessionLocal() as database:
        profiles = (
            _load_active_profiles(
                database
            )
        )

        if not profiles:
            print(
                "[INFO] Aucun profil "
                "athlète actif."
            )

            return 0

        print(
            "[INFO] Profils à traiter : "
            f"{len(profiles)}."
        )

        repository = (
            SqlTrainingSessionRepository(
                database
            )
        )

        push_service = (
            PushNotificationService(
                database
            )
        )

        for profile in profiles:
            user_id = (
                profile.user_id
            )

            print()
            print(
                "[INFO] Traitement du profil "
                f"{profile.id}."
            )

            try:
                sessions = (
                    repository
                    .list_sessions_between(
                        profile.id,
                        tomorrow,
                        tomorrow,
                    )
                )

                # Même moment que la montre : la séance de demain part dans
                # Intervals.icu, une séance annulée en est retirée.
                _sync_day_to_intervals(
                    database,
                    athlete_profile_id=profile.id,
                    day=tomorrow,
                )

                planned_sessions = [
                    training_session
                    for training_session
                    in sessions
                    if (
                        training_session.status
                        == "planned"
                    )
                ]

                if not planned_sessions:
                    print(
                        "[INFO] Aucune séance "
                        "planifiée le "
                        f"{tomorrow.isoformat()}."
                    )

                    continue

                advice, forecast = _weather(
                    profile,
                    target_date=tomorrow,
                )

                for training_session in (
                    planned_sessions
                ):
                    coros_message = _sync_session_to_coros(
                        database,
                        athlete_profile_id=profile.id,
                        session_id=training_session.id,
                    )
                    reminder = (
                        build_tomorrow_session_reminder(
                            training_session,
                            weather_advice=advice,
                        )
                    )
                    reminder_body = reminder.body
                    heat_note = _heat_note(training_session, forecast, tomorrow)
                    if heat_note:
                        reminder_body += " " + heat_note
                    if coros_message:
                        reminder_body += " " + coros_message

                    report = (
                        push_service
                        .send_training_reminder(
                            user_id=user_id,
                            title=reminder.title,
                            body=reminder_body,
                            url=reminder.url,
                            kind="tomorrow_session",
                        )
                    )

                    total_sent += (
                        report.sent
                    )

                    total_failed += (
                        report.failed
                    )

                    total_removed += (
                        report.removed
                    )

                    print(
                        "[OK] Rappel :",
                        training_session.title,
                    )

                    if (
                        advice is not None
                        and advice.message
                    ):
                        print(
                            "[INFO] Conseil météo :",
                            advice.message,
                        )

            except Exception as exc:
                profile_failures += 1

                print(
                    "[ERREUR] Profil "
                    f"{profile.id} : {exc}"
                )

                continue

        # Après les envois : la montre et le plan sont-ils d'accord sur les jours à venir ?
        # Lecture seule chez COROS ; un écart n'est signalé qu'une fois.
        from opencoach.services.watch_calendar_check import check_and_notify_safely

        for profile in profiles:
            gaps = check_and_notify_safely(database, profile.id)
            if gaps:
                print(f"[AVERTISSEMENT] Montre pas à jour pour {profile.id} : {len(gaps)} écart(s).")

        print()
        print("=" * 72)
        print(" BILAN RAPPELS")
        print("=" * 72)

        print(
            "Envoyées   :",
            total_sent,
        )

        print(
            "Échecs     :",
            total_failed,
        )

        print(
            "Supprimées :",
            total_removed,
        )

        print(
            "Profils KO  :",
            profile_failures,
        )

    if profile_failures:
        return 1

    return 0


if __name__ == "__main__":
    from opencoach.services.problem_log import run_logged_task

    raise SystemExit(run_logged_task("Rappel de la séance du lendemain", main))
