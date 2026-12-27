from datetime import date, datetime
from types import SimpleNamespace

from opencoach.commands import refresh_daily_health as collecte

from opencoach.commands.refresh_daily_health import (
    _health_data_available,
    _is_final_check,
    _within_refresh_window,
)


def wellness(
    **values,
):
    defaults = {
        "hrv": None,
        "resting_hr": None,
        "sleep_seconds": None,
        "sleep_score": None,
        "avg_sleeping_hr": None,
        "spo2": None,
    }

    defaults.update(
        values
    )

    return SimpleNamespace(
        **defaults
    )


def test_missing_wellness_is_not_available():
    assert not _health_data_available(
        None
    )


def test_ctl_only_is_not_health_data():
    item = wellness()

    item.fitness_ctl = 50

    assert not _health_data_available(
        item
    )


def test_hrv_marks_health_as_available():
    assert _health_data_available(
        wellness(
            hrv=52,
        )
    )


def test_sleep_marks_health_as_available():
    assert _health_data_available(
        wellness(
            sleep_seconds=28000,
        )
    )


def test_refresh_window_starts_at_8():
    assert _within_refresh_window(
        datetime(
            2026,
            9,
            2,
            8,
            0,
        )
    )


def test_refresh_window_excludes_7():
    assert not _within_refresh_window(
        datetime(
            2026,
            9,
            2,
            7,
            59,
        )
    )


def test_final_check_from_10():
    assert _is_final_check(
        datetime(
            2026,
            9,
            2,
            10,
            0,
        )
    )

def test_partner_sync_failure_does_not_block_incremental_sync(
    monkeypatch,
) -> None:
    calls = {
        "partner": 0,
        "incremental": 0,
    }

    class FakeClient:
        web_cookie = "cookie-fictif"

        def trigger_partner_sync(self) -> None:
            calls["partner"] += 1
            raise RuntimeError(
                "partner sync unavailable"
            )

    class FakeResult:
        synced_wellness_days = 1

    class FakeService:
        def sync_incremental(
            self,
            profile_id,
        ):
            calls["incremental"] += 1
            return FakeResult()

    class FakeWellnessRepository:
        def __init__(
            self,
            session,
        ) -> None:
            self.session = session

        def get_by_date(
            self,
            profile_id,
            wellness_date,
            *,
            provider,
        ):
            return None

    class FakeSession:
        def __enter__(self):
            return self

        def __exit__(
            self,
            exc_type,
            exc,
            tb,
        ):
            return False

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health.SessionLocal",
        lambda: FakeSession(),
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health."
        "list_intervals_sync_targets",
        lambda session: [
            SimpleNamespace(
                user_id=456,
                athlete_profile_id=123,
            )
        ],
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health."
        "list_coros_health_targets",
        lambda session: [],
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health."
        "SqlWellnessRepository",
        FakeWellnessRepository,
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health."
        "_build_intervals_client",
        lambda session, profile_id: FakeClient(),
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health."
        "build_service",
        lambda session, profile_id: FakeService(),
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health.time.sleep",
        lambda seconds: None,
    )

    monkeypatch.setattr(
        "opencoach.commands.refresh_daily_health.datetime",
        type(
            "FakeDateTime",
            (),
            {
                "now": staticmethod(
                    lambda: datetime(
                        2026,
                        9,
                        2,
                        8,
                        15,
                    )
                )
            },
        ),
    )

    from opencoach.commands.refresh_daily_health import main

    result = main([])

    assert result == 0
    assert calls["partner"] == 1
    assert calls["incremental"] == 1



def test_no_web_cookie_imports_without_warning(monkeypatch, capsys) -> None:
    # Sans cookie de session, la relance des partenaires est facultative :
    # l'import se fait, et rien n'est signalé au Journal.
    calls = {"partner": 0, "incremental": 0}

    class FakeClient:
        web_cookie = None

        def trigger_partner_sync(self) -> None:
            calls["partner"] += 1

    class FakeService:
        def sync_incremental(self, profile_id):
            calls["incremental"] += 1
            return SimpleNamespace(synced_wellness_days=1)

    from opencoach.commands import refresh_daily_health as module

    monkeypatch.setattr(module, "_build_intervals_client", lambda session, profile_id: FakeClient())
    monkeypatch.setattr(module, "build_service", lambda session, profile_id: FakeService())
    monkeypatch.setattr(module.time, "sleep", lambda seconds: None)

    module._sync_intervals(None, 123)

    output = capsys.readouterr().out
    assert calls == {"partner": 0, "incremental": 1}
    assert "AVERTISSEMENT" not in output


# --- Données santé fournies par COROS -------------------------------------



class _Session:
    def __init__(self):
        self.expired = 0

    def expire_all(self):
        self.expired += 1


def _depot(donnees_par_source):
    class Depot:
        def __init__(self, session):
            pass

        def get_by_date(self, profile_id, wellness_date, *, provider):
            valeur = donnees_par_source.get(provider)
            return valeur() if callable(valeur) else valeur

    return Depot


def _cible(*sources):
    return collecte.HealthTarget(
        user_id="u1",
        athlete_profile_id="p1",
        providers=frozenset(sources),
    )


def _patch_commun(monkeypatch, donnees, notifications, synchros):
    monkeypatch.setattr(collecte, "SqlWellnessRepository", _depot(donnees))
    monkeypatch.setattr(
        collecte,
        "_send_final_failure_notification",
        lambda session, *, user_id, providers=None: notifications.append(user_id),
    )
    monkeypatch.setattr(
        collecte,
        "sync_coros_profile",
        lambda profile_id, now=None: synchros.append(profile_id) or "success",
    )
    monkeypatch.setattr(
        collecte,
        "_sync_intervals",
        lambda session, profile_id: synchros.append("intervals"),
    )


def test_donnees_coros_du_jour_evitent_la_fausse_alerte(monkeypatch):
    # Cas réel : Intervals.icu ne reçoit jamais la santé d'une montre
    # COROS ; seules les données COROS sont renseignées.
    notifications, synchros = [], []
    _patch_commun(
        monkeypatch,
        {"coros": SimpleNamespace(hrv=40.0, resting_hr=54, sleep_seconds=26220,
                                  sleep_score=70.0, avg_sleeping_hr=None, spo2=None),
         "intervals": None},
        notifications,
        synchros,
    )

    ok = collecte._refresh_target(
        _Session(),
        target=_cible("coros", "intervals"),
        today=date(2026, 12, 3),
        now=datetime(2026, 12, 3, 10, 0),
    )

    assert ok is True
    assert notifications == []
    assert synchros == []


def test_synchro_coros_lancee_quand_les_donnees_manquent(monkeypatch):
    notifications, synchros = [], []
    importees = {"fait": False}

    def coros():
        if importees["fait"]:
            return SimpleNamespace(hrv=42.0, resting_hr=None, sleep_seconds=None,
                                   sleep_score=None, avg_sleeping_hr=None, spo2=None)
        return None

    _patch_commun(monkeypatch, {"coros": coros}, notifications, synchros)

    def synchro(profile_id, now=None):
        synchros.append(profile_id)
        importees["fait"] = True
        return "success"

    monkeypatch.setattr(collecte, "sync_coros_profile", synchro)

    session = _Session()
    ok = collecte._refresh_target(
        session,
        target=_cible("coros", "intervals"),
        today=date(2026, 12, 3),
        now=datetime(2026, 12, 3, 10, 0),
    )

    assert ok is True
    assert synchros == ["p1"]
    assert session.expired == 1
    assert notifications == []


def test_alerte_finale_si_aucune_source_ne_fournit_la_sante(monkeypatch):
    notifications, synchros = [], []
    _patch_commun(monkeypatch, {}, notifications, synchros)

    ok = collecte._refresh_target(
        _Session(),
        target=_cible("coros", "intervals"),
        today=date(2026, 12, 3),
        now=datetime(2026, 12, 3, 10, 0),
    )

    assert ok is True
    assert synchros == ["p1", "intervals"]
    assert notifications == ["u1"]


def test_pas_d_alerte_avant_le_controle_final(monkeypatch):
    notifications, synchros = [], []
    _patch_commun(monkeypatch, {}, notifications, synchros)

    collecte._refresh_target(
        _Session(),
        target=_cible("coros"),
        today=date(2026, 12, 3),
        now=datetime(2026, 12, 3, 8, 30),
    )

    assert notifications == []


def test_cibles_reunissent_coros_et_intervals(monkeypatch):
    monkeypatch.setattr(collecte, "list_coros_health_targets", lambda s: [("u1", "p1"), ("u2", "p2")])
    monkeypatch.setattr(
        collecte,
        "list_intervals_sync_targets",
        lambda s: [SimpleNamespace(user_id="u1", athlete_profile_id="p1")],
    )

    cibles = {c.athlete_profile_id: c.providers for c in collecte.list_health_targets(None)}

    assert cibles == {"p1": frozenset({"coros", "intervals"}), "p2": frozenset({"coros"})}


def test_alerte_de_la_nuit_sans_coros_ne_parle_pas_de_l_app_coros(monkeypatch):
    envois = []

    class Service:
        def __init__(self, session):
            pass

        def send_system_sync_error(self, **kwargs):
            envois.append(kwargs)
            return type("Rapport", (), {"sent": 1})()

    monkeypatch.setattr(collecte, "PushNotificationService", Service)
    collecte._send_final_failure_notification(None, user_id="u1", providers=frozenset({"intervals"}))
    collecte._send_final_failure_notification(None, user_id="u1", providers=frozenset({"coros", "intervals"}))
    assert "COROS" not in envois[0]["body"] and "l'application de ta montre" in envois[0]["body"]
    assert "l'app COROS" in envois[1]["body"]
    assert envois[0]["url"] == "/health"
