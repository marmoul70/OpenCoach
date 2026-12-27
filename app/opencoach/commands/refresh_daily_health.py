"""Collecte automatique des données santé du jour."""

from __future__ import annotations

import argparse
import time

from dataclasses import dataclass

from collections.abc import Sequence
from datetime import (
    date,
    datetime,
)


from opencoach.commands.sync_coros import (
    list_coros_health_targets,
    sync_coros_profile,
)
from opencoach.commands.sync_intervals import (
    build_service,
    list_intervals_sync_targets,
)
from opencoach.database.repositories import (
    SqlIntegrationConnectionRepository,
    SqlWellnessRepository,
)
from opencoach.database.session import (
    SessionLocal,
)
from opencoach.integrations.intervals import (
    IntervalsClient,
)
from opencoach.security import (
    SecretCipher,
)
from opencoach.services import (
    IntegrationConnectionService,
)
from opencoach.services.push_notification import (
    PushNotificationService,
)


# Fournisseurs pouvant apporter les données santé du jour
# (VFC, FC de repos, sommeil…). Avec une montre COROS, elles
# arrivent par COROS et non par Intervals.icu.
HEALTH_PROVIDERS = ("coros", "intervals")

WAIT_SECONDS = 30


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Actualise les données santé "
            "quotidiennes depuis COROS et Intervals.icu."
        ),
    )

    parser.add_argument(
        "--force",
        action="store_true",
        help=(
            "Ignore la fenêtre horaire "
            "08:00-10:00."
        ),
    )

    return parser


def _within_refresh_window(
    now: datetime,
) -> bool:
    return (
        8
        <= now.hour
        <= 10
    )


def _is_final_check(
    now: datetime,
) -> bool:
    return now.hour >= 10


def _health_data_available(
    wellness,
) -> bool:
    if wellness is None:
        return False

    values = (
        wellness.hrv,
        wellness.resting_hr,
        wellness.sleep_seconds,
        wellness.sleep_score,
        wellness.avg_sleeping_hr,
        wellness.spo2,
    )

    return any(
        value is not None
        for value in values
    )


@dataclass(frozen=True, slots=True)
class HealthTarget:
    """Profil à surveiller et sources santé connectées."""

    user_id: object
    athlete_profile_id: object
    providers: frozenset[str]


def list_health_targets(
    session,
) -> list[HealthTarget]:
    """Réunit les profils connectés à COROS et/ou Intervals.icu."""

    providers: dict[object, set[str]] = {}
    users: dict[object, object] = {}

    for user_id, profile_id in list_coros_health_targets(session):
        providers.setdefault(profile_id, set()).add("coros")
        users[profile_id] = user_id

    for target in list_intervals_sync_targets(session):
        providers.setdefault(target.athlete_profile_id, set()).add("intervals")
        users[target.athlete_profile_id] = target.user_id

    return [
        HealthTarget(
            user_id=users[profile_id],
            athlete_profile_id=profile_id,
            providers=frozenset(sources),
        )
        for profile_id, sources in providers.items()
    ]


def _health_data_available_today(
    wellness_repository,
    profile_id,
    today: date,
) -> bool:
    """Vrai si une des sources a fourni des données santé du jour."""

    return any(
        _health_data_available(
            wellness_repository.get_by_date(
                profile_id,
                today,
                provider=provider,
            )
        )
        for provider in HEALTH_PROVIDERS
    )


def _build_intervals_client(
    session,
    athlete_profile_id,
) -> IntervalsClient:
    repository = (
        SqlIntegrationConnectionRepository(
            session
        )
    )

    connection_service = (
        IntegrationConnectionService(
            repository=repository,
            cipher=SecretCipher.from_env(),
        )
    )

    credentials = (
        connection_service
        .get_credentials(
            athlete_profile_id,
            "intervals",
        )
    )

    return IntervalsClient(
        api_key=credentials.secret,
        athlete_id=credentials.athlete_id,
        web_cookie=credentials.web_cookie,
    )


def _send_final_failure_notification(
    session,
    *,
    user_id,
    providers=frozenset({"coros"}),
) -> None:
    # Sans COROS, la montre passe par Intervals.icu : ne pas parler de l'app COROS.
    app = "l'app COROS" if "coros" in providers else "l'application de ta montre"
    report = (
        PushNotificationService(
            session
        )
        .send_system_sync_error(
            user_id=user_id,
            title=(
                "Données de la nuit absentes"
            ),
            body=(
                "Les mesures de ta nuit (VFC, sommeil) ne sont pas "
                f"arrivées. Ouvre {app} pour synchroniser ta "
                "montre, puis touche « Synchro » dans Forme."
            ),
            url="/health",
        )
    )

    print(
        "[INFO] Notification envoyée : "
        f"{report.sent}"
    )


class _NoPartnerSync(Exception):
    """Relance des partenaires impossible sans cookie : rien à signaler."""


def _sync_intervals(
    session,
    profile_id,
) -> None:
    """Déclenche la synchro partenaire puis l'import Intervals.icu."""

    client = (
        _build_intervals_client(
            session,
            profile_id,
        )
    )

    try:
        # Facultatif : sans cookie de session, Intervals.icu n'est pas relancé
        # et l'import se fait quand même. Ce n'est pas un problème à signaler.
        if not getattr(client, "web_cookie", None):
            raise _NoPartnerSync
        client.trigger_partner_sync()

        print(
            "[INFO] Synchronisation partenaire "
            "Intervals.icu déclenchée. "
            f"Attente de {WAIT_SECONDS} secondes."
        )

        time.sleep(
            WAIT_SECONDS
        )

    except _NoPartnerSync:
        print(
            "[INFO] Pas de cookie Intervals.icu : "
            "import sans relance des partenaires."
        )

    except Exception as exc:
        print(
            "[AVERTISSEMENT] Synchronisation partenaire "
            "indisponible : "
            f"{exc}"
        )

    result = (
        build_service(
            session,
            profile_id,
        )
        .sync_incremental(
            profile_id,
        )
    )

    print(
        "[INFO] Synchronisation Intervals.icu terminée : "
        f"{result.synced_wellness_days} jour(s) Wellness."
    )


def _refresh_target(
    session,
    *,
    target: HealthTarget,
    today: date,
    now: datetime,
) -> bool:
    """Actualise les données santé d'un profil.

    Retourne False si une synchronisation a échoué.
    """

    profile_id = (
        target.athlete_profile_id
    )

    wellness_repository = (
        SqlWellnessRepository(
            session
        )
    )

    if _health_data_available_today(
        wellness_repository,
        profile_id,
        today,
    ):
        print(
            "[OK] Données santé du jour "
            f"déjà disponibles pour {profile_id}."
        )

        return True

    print(
        "[INFO] Données santé absentes "
        f"pour {profile_id}."
    )

    sync_ok = True

    if "coros" in target.providers:
        try:
            status = sync_coros_profile(
                profile_id,
            )
            print(
                "[INFO] Synchronisation COROS : "
                f"{status}."
            )
            if status not in {"success", "busy"}:
                sync_ok = False
        except Exception as exc:
            sync_ok = False
            print(
                "[ERREUR] Synchronisation COROS "
                f"pour {profile_id} : {exc}"
            )

        # La session courante doit relire les données importées
        # par le job COROS (autre session).
        session.expire_all()

    if (
        "intervals" in target.providers
        and not _health_data_available_today(
            wellness_repository,
            profile_id,
            today,
        )
    ):
        try:
            _sync_intervals(
                session,
                profile_id,
            )
        except Exception as exc:
            sync_ok = False
            print(
                "[ERREUR] Collecte Intervals.icu "
                f"pour {profile_id} : {exc}"
            )

    if _health_data_available_today(
        wellness_repository,
        profile_id,
        today,
    ):
        print(
            "[OK] Données santé récupérées "
            f"pour {profile_id}."
        )

        return True

    print(
        "[INFO] Les données santé "
        "ne sont pas encore disponibles "
        f"pour {profile_id}."
    )

    if _is_final_check(
        now
    ):
        try:
            _send_final_failure_notification(
                session,
                user_id=target.user_id,
                providers=target.providers,
            )

        except Exception as exc:
            print(
                "[ERREUR] Notification : "
                f"{exc}"
            )

    return sync_ok


def _remind_checkin(
    session,
    *,
    target: HealthTarget,
    today: date,
) -> None:
    """Rappel de check-in si la nuit et la séance du jour le justifient."""

    from opencoach.coaching.checkin_reminder import (
        send_checkin_reminder_if_needed,
    )

    try:
        if send_checkin_reminder_if_needed(
            session,
            athlete_profile_id=target.athlete_profile_id,
            user_id=target.user_id,
            today=today,
        ):
            print("[INFO] Rappel de check-in envoyé.")
    except Exception as exc:
        rollback = getattr(session, "rollback", None)
        if rollback is not None:
            rollback()
        print(
            "[AVERTISSEMENT] Rappel de check-in impossible : "
            f"{exc}"
        )


def _send_monthly_summary(
    session,
    *,
    target: HealthTarget,
    today: date,
) -> str:
    """Bilan du mois écoulé, du 1er au 3 du mois."""

    from opencoach.services.monthly_summary import send_monthly_summary

    try:
        status = send_monthly_summary(
            session,
            athlete_profile_id=target.athlete_profile_id,
            user_id=target.user_id,
            today=today,
        )
    except Exception as exc:
        rollback = getattr(session, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Bilan du mois impossible : {exc}")
        return "failed"
    if status != "not_today":
        print(f"[INFO] Bilan du mois : {status}.")
    return status


def _send_morning_briefing(
    session,
    *,
    target: HealthTarget,
    today: date,
    now: datetime,
) -> str:
    """Notification du matin dès que la nuit est synchronisée."""

    from opencoach.services.morning_briefing import send_morning_briefing

    try:
        status = send_morning_briefing(
            session,
            athlete_profile_id=target.athlete_profile_id,
            user_id=target.user_id,
            today=today,
            now=now,
            night_data_available=_health_data_available_today(
                SqlWellnessRepository(session),
                target.athlete_profile_id,
                today,
            ),
            final_attempt=_is_final_check(now),
        )
    except Exception as exc:
        rollback = getattr(session, "rollback", None)
        if rollback is not None:
            rollback()
        print(
            "[AVERTISSEMENT] Notification du matin impossible : "
            f"{exc}"
        )
        return "failed"
    print(f"[INFO] Notification du matin : {status}.")
    return status


def main(
    argv: Sequence[str] | None = None,
) -> int:
    args = (
        build_parser()
        .parse_args(argv)
    )

    now = datetime.now()

    if (
        not args.force
        and not _within_refresh_window(
            now
        )
    ):
        print(
            "[INFO] Hors fenêtre "
            "de collecte 08:00-10:00."
        )

        return 0

    today = date.today()

    with SessionLocal() as session:
        targets = (
            list_health_targets(
                session
            )
        )

        if not targets:
            print(
                "[INFO] Aucun profil COROS ou Intervals.icu "
                "éligible à la collecte santé."
            )

            return 0

        print(
            "[INFO] Profils à traiter : "
            f"{len(targets)}."
        )

        failures = 0

        # Garde-fou : signale une synchro COROS arrêtée.
        from opencoach.services.sync_watchdog import run_watchdog_safely

        run_watchdog_safely(session)

        for target in targets:
            print(
                "[INFO] Traitement du profil "
                f"{target.athlete_profile_id}."
            )

            if not _refresh_target(
                session,
                target=target,
                today=today,
                now=now,
            ):
                failures += 1

            morning = _send_morning_briefing(
                session,
                target=target,
                today=today,
                now=now,
            )
            # Le briefing du matin reprend déjà l'invitation au check-in.
            if morning == "failed":
                _remind_checkin(
                    session,
                    target=target,
                    today=today,
                )

            _send_monthly_summary(
                session,
                target=target,
                today=today,
            )

        if failures:
            print(
                "[ERREUR] Collecte santé terminée "
                f"avec {failures} échec(s)."
            )

            return 1

        print(
            "[OK] Collecte santé terminée "
            "pour tous les profils."
        )

        return 0


if __name__ == "__main__":
    from opencoach.services.problem_log import run_logged_task

    raise SystemExit(run_logged_task("Collecte santé du matin", main))
