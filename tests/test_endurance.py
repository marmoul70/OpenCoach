"""Endurance en sortie longue : mesure, suivi, coach et API."""

import random
from datetime import date, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.endurance import (
    EnduranceOuting,
    compare_outing,
    long_run_advice,
    summarize_endurance,
)
from opencoach.database.base import Base
from opencoach.database.models import (
    Activity,
    ActivityDetail,
    ActivityDurability,
    ActivityStream,
    AthleteProfile,
    User,
)
from opencoach.database.session import get_db
from opencoach.services.endurance import (
    fill_temperatures,
    load_endurance_outings,
    refresh_endurance,
)
from opencoach.training.durability import flat_equivalent, measure_drift
from opencoach.weather.activity_weather import ActivityWeatherError

TODAY = date(2026, 12, 12)


def run(minutes=90, *, drift=0.0, hills=0.0, speed=lambda second: 3.0):
    """Sortie simulée, un point par 5 s ; ``hills`` = pente des bosses."""

    total = minutes * 60
    time, distance, heart, altitude = [], [], [], []
    meters = height = 0.0
    for second in range(0, total, 5):
        grade = hills if (second // 300) % 2 == 0 else -hills
        # Effort constant : on ralentit en montée, on accélère en descente.
        pace = speed(second) / flat_equivalent(grade)
        time.append(second)
        distance.append(meters)
        heart.append(140 * (1 + drift / 100) if second >= total / 2 else 140)
        altitude.append(height)
        meters += pace * 5
        height += pace * 5 * grade
    return {"time_s": time, "distance_m": distance, "heart_rate": heart, "altitude_m": altitude}


# --- Mesure --------------------------------------------------------------


def test_effort_stable_puis_derive():
    assert measure_drift(**run()) == pytest.approx(0, abs=0.2)
    # L'échauffement est exclu : le milieu se décale, la valeur baisse un peu.
    assert measure_drift(**run(drift=10)) == pytest.approx(9, abs=0.7)


def test_la_pente_ne_compte_pas_comme_une_derive():
    assert measure_drift(**run(hills=0.04), climb_per_km=20) == pytest.approx(0, abs=1)


def test_mesure_refusee_quand_elle_n_est_pas_fiable():
    fast_slow = run(speed=lambda second: 4.5 if (second // 180) % 2 else 2.2)
    assert measure_drift(**fast_slow) is None  # fractionné
    assert measure_drift(**run(minutes=30)) is None  # trop court
    assert measure_drift(**run(), climb_per_km=45) is None  # montagne
    flat = run()
    assert measure_drift(**{**flat, "altitude_m": ()}, climb_per_km=20) is None  # relief inconnu
    assert measure_drift(**{**flat, "altitude_m": ()}, climb_per_km=5) is not None
    broken = {**flat, "heart_rate": [68] * len(flat["time_s"])}
    assert measure_drift(**broken) is None  # capteur défaillant
    assert measure_drift(time_s=[], heart_rate=[]) is None


# --- Règles du coach -------------------------------------------------------


def outings(*values, first=250, step=20, temperature=10.0):
    return [
        EnduranceOuting(uuid4(), TODAY - timedelta(days=first - index * step), 100, value, temperature)
        for index, value in enumerate(values)
    ]


def test_progression_annoncee_avec_prudence():
    before = outings(7, 8, 6, first=300)
    summary = summarize_endurance([*before, *outings(2, 1, 3, first=60)], today=TODAY)
    assert (summary.level, summary.change) == ("solid", "better")
    assert "+2 % sur tes 3 dernières" in summary.message
    assert summary.message.endswith("à confirmer sur les prochaines.")
    assert "garde la même gestion" in long_run_advice(summary)


def test_petit_ecart_stable_et_niveau_fragile():
    summary = summarize_endurance(
        [*outings(12, 11, 13, first=300), *outings(13, 12, 14, first=60)], today=TODAY
    )
    assert (summary.level, summary.change) == ("fragile", "stable")
    assert "pars plus doucement" in long_run_advice(summary)


def test_chaleur_mise_a_part_et_trois_sorties_minimum():
    hot = outings(15, 16, first=40, temperature=28.0)
    assert summarize_endurance([*outings(2, 3, first=100), *hot], today=TODAY) is None
    summary = summarize_endurance([*outings(2, 3, 2, first=100), *hot], today=TODAY)
    assert summary.recent_percent == 2


def test_comparaison_d_une_sortie():
    earlier = outings(6, 7, 8)

    def compare(drift, seconds=6000, temperature=12.0, items=earlier):
        return compare_outing(
            drift_percent=drift, moving_seconds=seconds, temperature_c=temperature, earlier=items
        )

    assert compare(2).startswith("Tu as mieux tenu la durée : +2 %")
    assert compare(12).startswith("Tu as moins bien tenu")
    assert "comme d'habitude" in compare(8)
    assert compare(2, seconds=3600) is None
    assert compare(12, temperature=29.0) is None
    assert compare(2, items=earlier[:2]) is None
    assert compare(None) is None


# --- Base et API -------------------------------------------------------------


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


def profile(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    item = AthleteProfile(id=uuid4(), user_id=user.id, latitude=45.0, longitude=5.0)
    db.add(item)
    db.commit()
    return item


def add_activity(db, owner, days_ago, *, drift=0.0, provider="coros", streams=True, sport="Trail", minutes=90):
    start = datetime.combine(date.today() - timedelta(days=days_ago), datetime.min.time())
    activity = Activity(
        id=uuid4(), athlete_profile_id=owner.id, provider=provider, source=provider,
        provider_activity_id=str(uuid4()), name="Sortie", sport_type=sport,
        start_at=start, start_at_local=start, moving_time_seconds=minutes * 60,
        distance_m=16000, elevation_gain_m=50,
    )
    db.add(activity)
    db.flush()
    if streams:
        data = run(minutes, drift=drift)
        db.add(ActivityDetail(activity_id=activity.id, interval_summary=[]))
        db.flush()
        for kind, key in (("time", "time_s"), ("distance", "distance_m"), ("heartrate", "heart_rate"), ("altitude", "altitude_m")):
            db.add(ActivityStream(id=uuid4(), activity_id=activity.id, stream_type=kind, data=data[key]))
    db.commit()
    return activity


def test_mesures_une_seule_fois_sans_doublon(db):
    owner = profile(db)
    add_activity(db, owner, 10, drift=5)
    # Même sortie chez Intervals, avec ses flux : comptée une fois.
    add_activity(db, owner, 10, drift=5, provider="intervals")
    # Copie COROS sans détail : celle d'Intervals sert de mesure.
    add_activity(db, owner, 20, streams=False)
    add_activity(db, owner, 20, provider="intervals")
    add_activity(db, owner, 5, sport="Course sur tapis")
    add_activity(db, owner, 6, minutes=50)

    assert refresh_endurance(db, owner.id) == 3
    assert refresh_endurance(db, owner.id) == 0
    found = load_endurance_outings(db, owner.id, today=date.today())
    assert [(date.today() - item.day).days for item in found] == [20, 10]
    assert load_endurance_outings(db, profile(db).id, today=date.today()) == []


def test_temperature_demandee_une_fois_et_reessayee_en_cas_de_panne(db):
    owner = profile(db)
    add_activity(db, owner, 10)
    refresh_endurance(db, owner.id)

    def down(**_):
        raise ActivityWeatherError("panne")

    assert fill_temperatures(db, weather=down) == 0
    calls = []

    def warm(**values):
        calls.append(values["latitude"])
        return {"temperature_c": 27.0}

    assert fill_temperatures(db, weather=warm) == 1
    assert fill_temperatures(db, weather=warm) == 0
    assert calls == [45.0]  # sans GPS, la ville du profil
    assert load_endurance_outings(db, owner.id, today=date.today())[0].hot


def test_api_endurance(db):
    owner = profile(db)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: owner.id
    client = TestClient(app)

    empty = client.get("/api/training-stats/endurance").json()
    assert empty == {"outings": [], "recent_percent": None, "previous_percent": None, "message": None, "attention": False}

    for days in (10, 20, 30):
        add_activity(db, owner, days, drift=random.Random(days).uniform(1, 3))
    body = client.get("/api/training-stats/endurance").json()
    assert len(body["outings"]) == 3
    assert body["message"].startswith("Tu tiens bien la durée")
    assert body["attention"] is False
    assert db.scalar(select(func.count()).select_from(ActivityDurability)) == 3


def test_api_endurance_fragile_signalee(db):
    """Endurance fragile : `attention` vrai, la carte de Forme l'affiche en orange."""

    owner = profile(db)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: owner.id
    for days in (10, 20, 30):
        add_activity(db, owner, days, drift=14.0)
    body = TestClient(app).get("/api/training-stats/endurance").json()
    assert body["recent_percent"] is not None and body["recent_percent"] > 10
    assert body["attention"] is True
