"""Forme prévue jusqu'au jour d'une course : règles pures."""

from datetime import date, timedelta

from opencoach.training.form_projection import project, race_day_verdict, spread_week

MONDAY = date(2030, 3, 4)


def test_sans_charge_la_fatigue_retombe_plus_vite_que_la_forme():
    points = project(start=MONDAY, ctl=60.0, atl=80.0, loads={}, until=MONDAY + timedelta(days=14))
    assert len(points) == 14
    assert points[-1].ctl < 60 and points[-1].atl < points[-1].ctl
    assert points[-1].tsb > 0
    assert all(point.projected for point in points)


def test_charge_constante_ramene_forme_et_fatigue_vers_elle():
    loads = {MONDAY + timedelta(days=d): 100.0 for d in range(1, 200)}
    last = project(start=MONDAY, ctl=50.0, atl=50.0, loads=loads, until=MONDAY + timedelta(days=199))[-1]
    assert abs(last.ctl - 100) < 2 and abs(last.atl - 100) < 0.1


def test_semaine_repartie_avec_sortie_longue_et_jour_saute():
    loads = spread_week(
        week_start=MONDAY,
        minutes=300,
        load_per_minute=2.0,
        training_weekdays=(1, 3, 6),
        skip={MONDAY + timedelta(days=3)},
    )
    assert loads[MONDAY + timedelta(days=6)] == 600 * 0.35
    assert MONDAY + timedelta(days=3) not in loads
    assert round(loads[MONDAY + timedelta(days=1)], 1) == round(600 * 0.65 / 2, 1)


def test_verdicts_du_jour_j():
    assert race_day_verdict(tsb=15, ctl_now=60, ctl_race=70, primary=True).level == "good"
    assert race_day_verdict(tsb=-15, ctl_now=60, ctl_race=70, primary=True).level == "tired"
    assert race_day_verdict(tsb=2, ctl_now=60, ctl_race=70, primary=True).level == "fresh"
    assert race_day_verdict(tsb=30, ctl_now=60, ctl_race=70, primary=True).level == "too_fresh"
    # Course longue : un affûtage plus marqué reste dans la bonne plage.
    assert race_day_verdict(tsb=30, ctl_now=60, ctl_race=70, primary=True, long_race=True).level == "good"
    # Course de préparation : un peu de fatigue est normal.
    prep = race_day_verdict(tsb=-12, ctl_now=60, ctl_race=70, primary=False)
    assert prep.level == "good" and "60 à 70" in prep.text
    assert race_day_verdict(tsb=-25, ctl_now=60, ctl_race=70, primary=False).level == "tired"


# --- Données rassemblées (base en mémoire) -----------------------------------

from uuid import uuid4  # noqa: E402

import pytest  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from opencoach.database import models  # noqa: E402,F401
from opencoach.database.base import Base  # noqa: E402
from opencoach.database.models import Race, WellnessDaily  # noqa: E402
from opencoach.database.models.athlete_profile import AthleteProfile  # noqa: E402
from opencoach.database.models.athlete_constraint import AthleteConstraint as AthleteConstraintModel  # noqa: E402
from opencoach.database.models.user import User  # noqa: E402
from opencoach.services.form_projection import build_form_projection  # noqa: E402

TODAY = date(2030, 3, 6)


@pytest.fixture
def db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _setup(db, *, with_form=True):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille", available_days=[1, 3, 6])
    db.add(profile)
    if with_form:
        for offset in range(10):
            day = TODAY - timedelta(days=offset)
            db.add(WellnessDaily(athlete_profile_id=profile.id, provider="coros", date=day, fitness_ctl=60, fatigue_atl=75))
            db.add(WellnessDaily(athlete_profile_id=profile.id, provider="intervals", date=day, fitness_ctl=20, fatigue_atl=10))
    race = Race(athlete_profile_id=profile.id, date=TODAY + timedelta(days=40), name="Trail test",
                location="Quelque part", race_type="trail", priority="primary", distance_km=40, status="planned")
    db.add(race)
    db.commit()
    return profile, race


def _build(db, profile, race, minutes=None):
    return build_form_projection(
        db,
        athlete_profile_id=profile.id,
        race=race,
        today=TODAY,
        trajectory_minutes=minutes or {},
        race_minutes=lambda _race: 300,
    )


def test_sans_releve_de_forme_pas_de_projection(db):
    profile, race = _setup(db, with_form=False)
    assert _build(db, profile, race) is None


def test_projection_part_du_releve_coros_et_va_jusqu_a_la_veille(db):
    profile, race = _setup(db)
    monday = TODAY - timedelta(days=TODAY.weekday())
    weeks = {monday + timedelta(days=7 * i): 300.0 for i in range(7)}
    result = _build(db, profile, race, weeks)
    assert result.ctl_now == 60 and result.atl_now == 75
    future = [point for point in result.points if point.projected]
    # Le relevé du jour (matin, avant la séance) n'est pas le départ : la
    # journée en cours est prévue comme les suivantes.
    assert future[0].day == TODAY
    assert all(point.day < TODAY for point in result.points if not point.projected)
    assert future[-1].day == race.date - timedelta(days=1)
    assert result.verdict.level in {"good", "fresh", "tired", "too_fresh"}


def test_une_absence_retire_sa_charge(db):
    profile, race = _setup(db)
    monday = TODAY - timedelta(days=TODAY.weekday())
    weeks = {monday + timedelta(days=7 * i): 300.0 for i in range(7)}
    with_training = _build(db, profile, race, weeks)
    db.add(AthleteConstraintModel(
        id=uuid4(), athlete_profile_id=profile.id, start_date=TODAY + timedelta(days=7),
        end_date=TODAY + timedelta(days=20), constraint_type="travel", availability="unavailable",
        running_allowed=True, cross_training_allowed=True,
    ))
    db.commit()
    away = _build(db, profile, race, weeks)
    assert away.ctl_race < with_training.ctl_race
    assert away.absences == ((TODAY + timedelta(days=7), TODAY + timedelta(days=20)),)


def test_la_seance_du_jour_compte_et_un_peu_de_temps_plafonne(db):
    from opencoach.database.models import TrainingSession

    profile, race = _setup(db)
    without = _build(db, profile, race)
    db.add(TrainingSession(
        id=uuid4(), athlete_profile_id=profile.id, date=TODAY, type="threshold", title="Seuil",
        description="", duration_minutes=75, intensity="hard", status="planned",
    ))
    db.commit()
    with_session = _build(db, profile, race)
    today_point = next(point for point in with_session.points if point.day == TODAY)
    assert today_point.atl > next(point for point in without.points if point.day == TODAY).atl

    monday = TODAY - timedelta(days=TODAY.weekday())
    weeks = {monday + timedelta(days=7 * i): 400.0 for i in range(7)}
    full = _build(db, profile, race, weeks)
    db.add(AthleteConstraintModel(
        id=uuid4(), athlete_profile_id=profile.id, start_date=TODAY + timedelta(days=7),
        end_date=TODAY + timedelta(days=20), constraint_type="work", availability="limited",
        max_duration_minutes=20, running_allowed=True, cross_training_allowed=True,
    ))
    db.commit()
    short = _build(db, profile, race, weeks)
    assert short.ctl_race < full.ctl_race
    assert short.absences == ()


def test_valeurs_du_jour_affichees_calcul_depuis_la_veille(db):
    from sqlalchemy import select

    profile, race = _setup(db)
    row = db.scalar(select(WellnessDaily).where(WellnessDaily.date == TODAY, WellnessDaily.provider == "coros"))
    row.fitness_ctl, row.fatigue_atl = 58, 66
    db.commit()
    result = _build(db, profile, race)
    # Comme la montre et la page du coach : le relevé du jour.
    assert (result.ctl_now, result.atl_now) == (58, 66)
    # Le calcul repart de la veille (60 / 75), sans charge prévue ce jour-là.
    first = next(point for point in result.points if point.projected)
    assert first.day == TODAY and round(first.atl, 1) == round(75 - 75 / 7, 1)


def test_course_de_preparation_fraiche_n_est_pas_dite_fatiguee():
    fresh = race_day_verdict(tsb=10, ctl_now=68, ctl_race=67, primary=False)
    assert fresh.title == "Frais pour cette course" and "fatigue" not in fresh.title.lower()
    assert race_day_verdict(tsb=-5, ctl_now=68, ctl_race=67, primary=False).title == "Un peu de fatigue, c'est voulu"
    assert race_day_verdict(tsb=-25, ctl_now=68, ctl_race=67, primary=False).level == "tired"
