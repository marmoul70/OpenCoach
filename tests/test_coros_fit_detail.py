"""Détail des activités COROS lu dans leurs fichiers FIT."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from coros_fit_builder import build_fit
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import (
    Activity,
    AthleteProfile,
    CorosDailyData,
    IntegrationConnection,
    User,
)
from opencoach.database.repositories import SqlActivityDetailRepository
from opencoach.integrations.coros.errors import CorosMcpToolError
from opencoach.integrations.coros.fit_detail import CorosFitError, read_coros_fit
from opencoach.services.coros_activity_details import (
    FAILURES_KEY,
    MAX_ATTEMPTS,
    import_coros_activity_details,
    import_single_activity_detail,
)
from opencoach.training.activity_detail_view import build_activity_detail_view

START = datetime(2026, 12, 8, 8, 47, tzinfo=timezone.utc)
FIT_URL = "https://s3eu.coros.com/fit/v2/1/abc.fit"
NOW = datetime(2026, 12, 8, 12, tzinfo=timezone.utc)


def _sample_fit() -> bytes:
    records = [
        # seconde, distance, FC, vitesse, cadence/jambe, puissance
        (0, 0.0, 120, 3.0, 88, 250),
        (1, 3.0, 125, 3.0, 88, 255),
        (2, 6.0, 140, 3.2, 89, 260),
        (3, 9.2, 150, 3.2, 89, 262),
        # Pause de 60 s (montre arrêtée).
        (63, 9.2, 150, 0.0, 0, 0),
        (64, 12.0, 160, 2.8, 87, 270),
    ]
    laps = [
        (0, 2, 6.0, 128, 140, 3.0, 2),
        (2, 64, 6.0, 150, 160, 3.1, 5),
    ]
    return build_fit(start=START, records=records, laps=laps)


def test_le_fit_donne_flux_et_tours():
    detail = read_coros_fit(_sample_fit(), "482")[0]

    streams = detail.streams
    assert streams.available_types == (
        "time", "distance", "heartrate", "velocity_smooth", "cadence", "watts",
    )
    assert streams.time.data == (0, 1, 2, 3, 63, 64)
    assert streams.heartrate.data[2] == 140
    assert streams.velocity_smooth.data[2] == 3.2
    # Cadence en pas par minute, comme le résumé COROS.
    assert streams.cadence.data[0] == 176
    assert streams.watts.data[-1] == 270

    assert detail.provider_lap_count == 2
    first, second = detail.intervals
    assert (first.start_index, first.end_index) == (0, 2)
    assert (second.start_index, second.end_index) == (2, 6)
    assert first.interval_type == "LAP"
    assert first.label == "Tour 1"
    assert first.distance_m == 6.0
    assert first.average_heart_rate == 128
    assert second.moving_time_seconds == 62
    assert second.elevation_gain_m == 5


def test_un_fichier_illisible_est_signale():
    with pytest.raises(CorosFitError):
        read_coros_fit(b"pas un fit", "482")


def test_vue_detaillee_zones_et_courbe():
    detail = read_coros_fit(_sample_fit(), "482")[0]
    zones = {"z1": {"max_bpm": 130}, "z2": {"max_bpm": 145}, "z3": {"max_bpm": 155}}

    view = build_activity_detail_view(detail, zones)

    assert view["available"] is True
    assert [lap["label"] for lap in view["laps"]] == ["Tour 1", "Tour 2"]
    by_zone = {zone["zone"]: zone for zone in view["heart_rate_zones"]}
    # La pause de 60 s n'est pas comptée.
    assert by_zone["Z1"]["seconds"] == 2
    assert by_zone["Z2"]["seconds"] == 1
    assert by_zone["Z3"]["seconds"] == 1
    assert by_zone["Z2"]["min_bpm"] == 131
    # Une FC au-dessus de la dernière zone compte dans celle-ci.
    assert sum(zone["percent"] for zone in view["heart_rate_zones"]) == pytest.approx(100)
    chart = view["chart"]
    assert chart[0]["pace_seconds_per_km"] == 333
    assert chart[4]["pace_seconds_per_km"] is None


def test_vue_sans_detail_ni_zones():
    assert build_activity_detail_view(None, {})["available"] is False
    detail = read_coros_fit(_sample_fit(), "482")[0]
    assert build_activity_detail_view(detail, {})["heart_rate_zones"] == []


@pytest.fixture
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


@pytest.fixture
def profile(session):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    athlete = AthleteProfile(id=uuid4(), user_id=user.id)
    session.add(athlete)
    session.add(
        IntegrationConnection(
            id=uuid4(),
            athlete_profile_id=athlete.id,
            provider="coros",
            enabled=True,
            config={},
        )
    )
    session.commit()
    return athlete


def _activity(session, profile, label, *, day, sport="Trail"):
    session.add(
        Activity(
            id=uuid4(),
            athlete_profile_id=profile.id,
            provider="coros",
            provider_activity_id=label,
            name="Sortie",
            sport_type=sport,
            start_at=datetime(2026, 12, day, 8),
        )
    )
    session.commit()


class FakeClient:
    def __init__(self, *, refuse=False):
        self.calls = []
        self.refuse = refuse

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        if self.refuse:
            raise CorosMcpToolError("limite journalière atteinte")
        return {"content": [{"type": "text", "text": f"1. abc.fit\n   {FIT_URL}"}]}


def test_import_des_details_les_plus_recents(session, profile):
    _activity(session, profile, "ancienne", day=1)
    _activity(session, profile, "100", day=6)
    _activity(session, profile, "200", day=7)
    _activity(session, profile, "300", day=8, sport="Course extérieure")
    session.add(
        CorosDailyData(
            athlete_profile_id=profile.id,
            metric_date=datetime(2026, 12, 7).date(),
            category="activities",
            payload={"activities": [{"labelId": "200", "sportType": 104}]},
        )
    )
    session.commit()
    client = FakeClient()
    downloaded = []

    result = import_coros_activity_details(
        session,
        profile.id,
        client,
        max_downloads=2,
        now=NOW,
        download=lambda url: downloaded.append(url) or _sample_fit(),
    )

    assert result.imported == 2
    # Plus récente d'abord ; le code sport vient du relevé COROS, sinon du nom.
    assert [call[1] for call in client.calls] == [
        {"labelId": "300", "sportType": 100},
        {"labelId": "200", "sportType": 104},
    ]
    assert downloaded == [FIT_URL, FIT_URL]
    repository = SqlActivityDetailRepository(session)
    stored = {
        activity.provider_activity_id: repository.get_activity_detail(profile.id, activity.id)
        for activity in session.query(Activity).all()
    }
    assert stored["100"] is None
    assert stored["ancienne"] is None
    assert len(stored["300"].intervals) == 2
    assert stored["300"].streams.heartrate is not None

    # Le passage suivant ne reprend que la sortie récente restante :
    # l'historique ancien n'est pas rattrapé.
    client.calls.clear()
    import_coros_activity_details(
        session, profile.id, client, max_downloads=5, download=lambda url: _sample_fit(), now=NOW,
    )
    assert [call[1]["labelId"] for call in client.calls] == ["100"]


def test_fichier_illisible_abandonne_apres_plusieurs_essais(session, profile):
    _activity(session, profile, "100", day=7)
    client = FakeClient()

    for _ in range(MAX_ATTEMPTS + 1):
        import_coros_activity_details(
            session, profile.id, client, max_downloads=3, download=lambda url: b"illisible", now=NOW,
        )

    assert len(client.calls) == MAX_ATTEMPTS
    connection = session.query(IntegrationConnection).one()
    assert connection.config[FAILURES_KEY] == {"100": MAX_ATTEMPTS}


def test_refus_coros_arrete_le_passage(session, profile):
    _activity(session, profile, "100", day=7)
    _activity(session, profile, "200", day=8)
    client = FakeClient(refuse=True)

    result = import_coros_activity_details(
        session, profile.id, client, max_downloads=5, download=lambda url: _sample_fit(), now=NOW,
    )

    assert result.stopped is True
    assert result.imported == 0
    assert len(client.calls) == 1
    connection = session.query(IntegrationConnection).one()
    assert connection.config[FAILURES_KEY] == {}


def test_un_echec_n_efface_pas_la_sortie_importee_juste_avant(session, profile):
    # Plus récente d'abord : « 200 » est importée, puis le fichier de « 100 » est illisible.
    _activity(session, profile, "100", day=6)
    _activity(session, profile, "200", day=7)
    client = FakeClient()
    files = iter([_sample_fit(), b"illisible"])

    result = import_coros_activity_details(
        session, profile.id, client, max_downloads=5, download=lambda url: next(files), now=NOW,
    )

    assert result.imported == 1 and result.failed == ["100"]
    session.expire_all()
    repository = SqlActivityDetailRepository(session)
    kept = session.query(Activity).filter_by(provider_activity_id="200").one()
    assert repository.get_activity_detail(profile.id, kept.id) is not None


def test_sortie_en_cours_pas_encore_prete_sans_alerte(session, profile, caplog):
    # Sortie commencée il y a 2 h (encore en cours) : COROS n'a pas le fichier.
    # Ce n'est pas une alerte du journal, et la sortie d'avant est quand même importée.
    _activity(session, profile, "100", day=7)
    session.add(Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id="200",
        name="Sortie", sport_type="Trail", start_at=NOW.replace(tzinfo=None) - timedelta(hours=2),
    ))
    session.commit()
    client = FakeClient()

    def call_tool(name, arguments):
        client.calls.append((name, arguments))
        if arguments["labelId"] == "200":
            raise CorosMcpToolError("file not ready")
        return {"content": [{"type": "text", "text": f"1. abc.fit\n   {FIT_URL}"}]}

    client.call_tool = call_tool
    with caplog.at_level("INFO", logger="opencoach"):
        result = import_coros_activity_details(
            session, profile.id, client, max_downloads=5, download=lambda url: _sample_fit(), now=NOW,
        )

    assert result.stopped is False
    assert result.imported == 1
    assert not [r for r in caplog.records if r.levelname == "WARNING"]
    connection = session.query(IntegrationConnection).one()
    assert connection.config[FAILURES_KEY] == {}


def test_adresse_non_coros_refusee(session, profile):
    _activity(session, profile, "100", day=7)

    class OtherHost(FakeClient):
        def call_tool(self, name, arguments):
            return {"content": [{"type": "text", "text": "https://evil.example/x.fit"}]}

    downloaded = []
    result = import_coros_activity_details(
        session, profile.id, OtherHost(), max_downloads=1, now=NOW,
        download=lambda url: downloaded.append(url) or _sample_fit(),
    )

    assert downloaded == []
    assert result.failed == ["100"]


def test_import_a_la_demande_d_une_sortie_ancienne(session, profile):
    from sqlalchemy import select

    _activity(session, profile, "ancienne", day=1)
    activity = session.scalar(select(Activity).where(Activity.provider_activity_id == "ancienne"))
    client = FakeClient()

    status = import_single_activity_detail(
        session, profile.id, activity, client, download=lambda url: _sample_fit()
    )
    assert status == "imported"
    assert client.calls[0][0] == "queryActivityFitFileDownloadUrls"
    assert client.calls[0][1]["labelId"] == "ancienne"
    assert SqlActivityDetailRepository(session).get_activity_detail(profile.id, activity.id) is not None

    # Déjà présent : aucun nouvel appel à COROS.
    assert import_single_activity_detail(session, profile.id, activity, client) == "already"
    assert len(client.calls) == 1


def test_import_a_la_demande_quota_et_fichier_illisible(session, profile):
    from sqlalchemy import select

    _activity(session, profile, "ancienne", day=1)
    activity = session.scalar(select(Activity).where(Activity.provider_activity_id == "ancienne"))

    assert import_single_activity_detail(session, profile.id, activity, FakeClient(refuse=True)) == "quota"
    assert import_single_activity_detail(
        session, profile.id, activity, FakeClient(), download=lambda url: b"pas un fit"
    ) == "failed"
    # Une sortie d'un autre athlète n'est jamais traitée.
    assert import_single_activity_detail(session, uuid4(), activity, FakeClient()) == "unsupported"
