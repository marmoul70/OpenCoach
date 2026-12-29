"""Configuration globale de la suite de tests OpenCoach.

Ce module contient les garde-fous communs à pytest.

La suite de tests ne doit jamais accéder à la base SQLite réelle
située dans ``data/opencoach.db``.
"""

from pathlib import Path

import pytest
import sqlalchemy


PROJECT_ROOT = Path(__file__).resolve().parents[1]

PRODUCTION_DATABASE_PATH = (
    PROJECT_ROOT
    / "data"
    / "opencoach.db"
).resolve()


@pytest.fixture(
    autouse=True,
)
def protect_production_database(
    monkeypatch: pytest.MonkeyPatch,
):
    """Interdit l'ouverture de la base réelle pendant les tests."""

    original_create_engine = sqlalchemy.create_engine

    def guarded_create_engine(
        url,
        *args,
        **kwargs,
    ):
        url_string = str(url)

        if url_string.startswith("sqlite:///"):
            database_path = url_string.removeprefix(
                "sqlite:///"
            )

            if database_path != ":memory:":
                resolved_path = Path(
                    database_path
                ).expanduser().resolve()

                if (
                    resolved_path
                    == PRODUCTION_DATABASE_PATH
                ):
                    pytest.fail(
                        (
                            "Accès interdit à la base OpenCoach "
                            "réelle pendant les tests : "
                            f"{PRODUCTION_DATABASE_PATH}"
                        ),
                        pytrace=False,
                    )

        return original_create_engine(
            url,
            *args,
            **kwargs,
        )

    monkeypatch.setattr(
        sqlalchemy,
        "create_engine",
        guarded_create_engine,
    )


@pytest.fixture(
    autouse=True,
)
def disable_problem_log(
    monkeypatch: pytest.MonkeyPatch,
):
    """Les tests n'écrivent jamais dans le journal de la base réelle."""

    from opencoach.services import problem_log

    monkeypatch.setattr(problem_log, "ENABLED", False)


@pytest.fixture(
    autouse=True,
)
def no_real_fallback_email(
    monkeypatch: pytest.MonkeyPatch,
):
    """L'e-mail de secours des notifications ne part jamais pendant les tests."""

    from opencoach.services import notification_email

    monkeypatch.setattr(notification_email, "_deliver", lambda config, **message: None)


@pytest.fixture(autouse=True)
def background_inline():
    """Tâches de fond exécutées tout de suite en test, oubliées après chaque test."""

    from opencoach.services import background

    background.INLINE = True
    background.clear()
    yield
    background.clear()


@pytest.fixture(
    autouse=True,
)
def clear_activity_preview_cache():
    """Chaque test part d'un cache de vignettes vide."""

    from opencoach.services.activity_previews import clear_preview_cache
    from opencoach.services.best_efforts import clear_best_efforts_cache
    from opencoach.services.climb_profile import clear_climb_profile_cache
    from opencoach.services.climb_efficiency import clear_climb_efficiency_cache
    from opencoach.services.personal_heatmap import clear_personal_heatmap_cache
    from opencoach.services.watch_details import clear_watch_cache
    from opencoach.services.coros_records import clear_coros_records_cache
    from opencoach.services.sleep_stages import clear_sleep_stages_cache
    from opencoach.services.sleep_regularity import clear_sleep_regularity_cache
    from opencoach.services.watch_laps import clear_watch_laps_cache
    from opencoach.services.route_passages import clear_track_cache
    from opencoach.services.activity_compare import clear_sample_cache
    from opencoach.services.slope_finder import clear_slope_cache

    clear_preview_cache()
    clear_best_efforts_cache()
    clear_climb_profile_cache()
    clear_climb_efficiency_cache()
    clear_personal_heatmap_cache()
    clear_watch_cache()
    clear_coros_records_cache()
    clear_sleep_stages_cache()
    clear_sleep_regularity_cache()
    clear_watch_laps_cache()
    clear_track_cache()
    clear_sample_cache()
    clear_slope_cache()
    yield
    clear_preview_cache()
    clear_best_efforts_cache()
    clear_climb_profile_cache()
    clear_climb_efficiency_cache()
    clear_personal_heatmap_cache()


@pytest.fixture(
    autouse=True,
)
def isolate_system_alert_state(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
):
    """Les tests n'écrivent jamais l'état réel des alertes système."""

    from opencoach.services import server_health_alerts

    monkeypatch.setattr(server_health_alerts, "STATE_PATH", tmp_path / "server-health-alerts.json")

    from opencoach.services import system_notification_state

    original_init = system_notification_state.SystemNotificationState.__init__
    default_path = system_notification_state.STATE_PATH
    isolated_path = tmp_path / "system-alerts.json"

    def isolated_init(self, path=default_path):
        original_init(
            self,
            isolated_path if path == default_path else path,
        )

    monkeypatch.setattr(
        system_notification_state.SystemNotificationState,
        "__init__",
        isolated_init,
    )


@pytest.fixture(
    autouse=True,
)
def authenticate_api_tests(
    monkeypatch: pytest.MonkeyPatch,
    request: pytest.FixtureRequest,
):
    """Authentifie les requêtes API des tests fonctionnels.

    L'application protège les routes ``/api/*`` avec
    ``AuthenticationMiddleware``.

    Les tests métier ne testent pas l'authentification elle-même :
    ils doivent donc pouvoir atteindre directement leurs endpoints.

    Les tests dédiés à l'authentification peuvent demander le
    comportement réel avec le marqueur ``real_auth``.
    """

    if request.node.get_closest_marker(
        "real_auth"
    ) is not None:
        return

    from opencoach.authentication.auth import (
        SessionIdentity,
    )

    monkeypatch.setattr(
        (
            "opencoach.authentication.middleware."
            "read_active_session_identity"
        ),
        lambda token: SessionIdentity(
            user_id=(
                "00000000-0000-0000-0000-000000000001"
            ),
            expires_at=4102444800,
        ),
    )


@pytest.fixture(
    autouse=True,
)
def reset_rate_limits():
    """Toute la suite parle au nom du même compte : compteurs remis à zéro à chaque test."""

    from opencoach.services.rate_limits import limiter

    limiter.reset()
    yield
    limiter.reset()
