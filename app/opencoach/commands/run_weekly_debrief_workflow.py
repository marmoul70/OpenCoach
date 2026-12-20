"""Exécute le workflow hebdomadaire complet OpenCoach.

Ordre :
1. clôture / débrief ;
2. adaptation et planning N+1 ;
3. synchronisation workout Intervals.icu ;
4. notification Push finale.

Le moteur de débrief reste la source de vérité pour l'éligibilité.
"""

from __future__ import annotations

import argparse
from datetime import date, datetime, timedelta
from typing import Sequence
from uuid import UUID

from sqlalchemy import select

from opencoach.coaching.weekly_debrief_notification import (
    WeeklyDebriefNotificationService,
    WeeklyDebriefNotificationStatus,
)
from opencoach.coaching.volume_check import (
    build_weekly_volume_status,
    format_big_week_message,
)
from opencoach.commands import run_weekly_debrief
from opencoach.database.models import (
    AthleteProfile,
    Notification,
    User,
)
from opencoach.database.repositories.sql_training_session import (
    SqlTrainingSessionRepository,
)
from opencoach.database.repositories.sql_weekly_debrief import (
    SqlWeeklyDebriefRepository,
)
from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.database.session import SessionLocal
from opencoach.services.push_notification import (
    PushNotificationService,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Exécute le workflow hebdomadaire complet OpenCoach."
        )
    )

    parser.add_argument(
        "--reference-date",
        type=date.fromisoformat,
        default=None,
        help=(
            "Date de référence au format YYYY-MM-DD. "
            "Par défaut : aujourd'hui."
        ),
    )

    return parser


def _active_profiles(database) -> list[AthleteProfile]:
    statement = (
        select(AthleteProfile)
        .join(AthleteProfile.user)
        .where(User.active.is_(True))
        .order_by(AthleteProfile.id.asc())
    )

    return list(database.scalars(statement))


def _volume_message(
    database,
    athlete_profile_id: UUID,
    week_start: date,
) -> str | None:
    """Annonce une grosse semaine N+1, sans demander de validation."""

    profile = database.get(
        AthleteProfile,
        athlete_profile_id,
    )
    if profile is None:
        return None

    status = build_weekly_volume_status(
        week_start=week_start,
        declared_minutes=profile.weekly_duration_minutes,
        sessions=SqlTrainingSessionRepository(
            database
        ).list_sessions_between(
            athlete_profile_id,
            week_start,
            week_start + timedelta(days=6),
        ),
        plan=SqlWeeklyTrainingPlanRepository(
            database
        ).get_plan_for_week(
            athlete_profile_id,
            week_start,
        ),
    )
    return format_big_week_message(status)


def _send_monday_to_coros(
    database,
    athlete_profile_id: UUID,
    week_start: date,
) -> str | None:
    """Envoie la séance du lundi à la montre.

    Le rappel de 20 h envoie la séance du lendemain du lundi au samedi ; le
    dimanche, le programme n'existe qu'après le débrief : c'est donc ici.
    """

    from opencoach.commands.send_tomorrow_training_reminder import (
        _sync_session_to_coros,
    )

    messages = [
        message
        for session in SqlTrainingSessionRepository(
            database
        ).list_sessions_between(
            athlete_profile_id,
            week_start,
            week_start,
        )
        if session.status == "planned"
        # COROS refuse les séances de renforcement.
        and not session.type.startswith("strength")
        and (
            message := _sync_session_to_coros(
                database,
                athlete_profile_id=athlete_profile_id,
                session_id=session.id,
            )
        )
    ]
    return " ".join(messages) or None


_PLAN_READY_TITLE = "Programme hebdomadaire prêt"


def _notify_plan_without_debrief(
    database,
    push_service: PushNotificationService,
    profile: AthleteProfile,
    week_start: date,
) -> bool:
    """Annonce le programme créé après une semaine sans séance faite.

    Sans débrief, rien ne garde la trace de l'envoi : la notification
    enregistrée ce soir-là en tient lieu.
    """

    next_week = week_start + timedelta(days=7)
    plan = SqlWeeklyTrainingPlanRepository(database).get_plan_for_week(
        profile.id, next_week
    )
    sunday = week_start + timedelta(days=6)
    if (
        profile.user_id is None
        or plan is None
        or plan.generated_at is None
        or plan.generated_at.date() != sunday
    ):
        return False
    sessions = [
        session
        for session in SqlTrainingSessionRepository(
            database
        ).list_sessions_between(
            profile.id, next_week, next_week + timedelta(days=6)
        )
        if session.status == "planned"
    ]
    already = database.scalar(
        select(Notification.id).where(
            Notification.user_id == profile.user_id,
            Notification.title == _PLAN_READY_TITLE,
            Notification.created_at >= plan.generated_at,
        )
    )
    if not sessions or already is not None:
        return False

    body = (
        "Aucune séance notée cette semaine : pas de débrief, mais ton "
        "programme de la semaine prochaine est prêt."
    )
    coros = _send_monday_to_coros(database, profile.id, next_week)
    push_service.send_weekly_debrief_notification(
        user_id=profile.user_id,
        title=_PLAN_READY_TITLE,
        body=f"{body} {coros}" if coros else body,
        url="/training",
    )
    database.commit()
    return True


def _review_message(database, athlete_profile_id, week_start):
    """Verdict et suite du bilan de la semaine, pour la notification."""

    from opencoach.services.weekly_review import load_weekly_review

    review = load_weekly_review(
        database,
        athlete_profile_id,
        today=week_start + timedelta(days=6),
    )
    if review is None or review.week_start != week_start:
        return None
    return f"{review.headline} {review.summary}"


def _resolve_user_id(
    database,
    athlete_profile_id: UUID,
) -> UUID | None:
    profile = database.get(
        AthleteProfile,
        athlete_profile_id,
    )

    if profile is None:
        return None

    return profile.user_id


def _run_notifications(
    *,
    reference_date: date,
) -> int:
    week_start = (
        reference_date
        - timedelta(days=reference_date.weekday())
    )

    sent = 0
    already_sent = 0
    not_ready = 0
    no_debrief = 0
    no_recipient = 0
    failed = 0
    sync_incomplete = 0

    with SessionLocal() as database:
        profiles = _active_profiles(database)
        push_service = PushNotificationService(database)

        service = WeeklyDebriefNotificationService(
            debrief_repository=(
                SqlWeeklyDebriefRepository(database)
            ),
            training_session_reader=(
                SqlTrainingSessionRepository(database)
            ),
            push_service=push_service,
            review_resolver=lambda athlete_profile_id, start: (
                _review_message(database, athlete_profile_id, start)
            ),
            first_session_resolver=lambda athlete_profile_id, start: (
                _send_monday_to_coros(
                    database,
                    athlete_profile_id,
                    start,
                )
            ),
            user_id_resolver=lambda athlete_profile_id: (
                _resolve_user_id(
                    database,
                    athlete_profile_id,
                )
            ),
            volume_message_resolver=lambda athlete_profile_id, start: (
                _volume_message(
                    database,
                    athlete_profile_id,
                    start,
                )
            ),
        )

        for profile in profiles:
            result = service.execute(
                athlete_profile_id=profile.id,
                week_start=week_start,
            )

            if (
                result.status
                is WeeklyDebriefNotificationStatus.SENT
            ):
                sent += 1

            elif (
                result.status
                is WeeklyDebriefNotificationStatus.ALREADY_SENT
            ):
                already_sent += 1

            elif (
                result.status
                is WeeklyDebriefNotificationStatus.NOT_READY
            ):
                not_ready += 1

            elif (
                result.status
                is WeeklyDebriefNotificationStatus.NO_DEBRIEF
            ):
                if _notify_plan_without_debrief(
                    database, push_service, profile, week_start
                ):
                    sent += 1
                else:
                    no_debrief += 1

            elif (
                result.status
                is WeeklyDebriefNotificationStatus.NO_RECIPIENT
            ):
                no_recipient += 1

            else:
                failed += 1
                print(
                    "[ERREUR] Notification profil "
                    f"{profile.id}: {result.error}"
                )

            if result.sync_incomplete:
                sync_incomplete += 1

    print()
    print("=" * 72)
    print(" BILAN NOTIFICATIONS HEBDOMADAIRES")
    print("=" * 72)
    print("Envoyées           :", sent)
    print("Déjà envoyées      :", already_sent)
    print("Planning non prêt  :", not_ready)
    print("Sans débrief       :", no_debrief)
    print("Sans destinataire  :", no_recipient)
    print("Sync incomplète    :", sync_incomplete)
    print("Échecs             :", failed)

    return 1 if failed else 0


def main(
    argv: Sequence[str] | None = None,
    *,
    now: datetime | None = None,
) -> int:
    args = build_parser().parse_args(argv)

    execution_time = (
        now
        if now is not None
        else datetime.now().astimezone()
    )

    reference_date = (
        args.reference_date
        if args.reference_date is not None
        else execution_time.date()
    )

    weekly_rc = run_weekly_debrief.main(
        [
            "--reference-date",
            reference_date.isoformat(),
        ],
        now=execution_time,
    )

    if weekly_rc != 0:
        print(
            "[ERREUR] Le débrief hebdomadaire a échoué ; "
            "notification finale non exécutée."
        )
        return weekly_rc

    return _run_notifications(
        reference_date=reference_date
    )


if __name__ == "__main__":
    from opencoach.services.problem_log import run_logged_task

    raise SystemExit(run_logged_task("Débrief de la semaine", main))
