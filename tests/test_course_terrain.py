"""Séances de côte et de descente calées sur le parcours de la course."""

from datetime import date

from opencoach.planning.course_terrain import (
    CourseTerrain,
    TerrainFeature,
    build_course_terrain,
    downhill_guidance,
    uphill_guidance,
)
from opencoach.planning.race_course import CourseSection
from opencoach.planning.sessions.prescription.intervals import build_work_structure
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase

RACE_DATE = date(2027, 2, 6)


def _section(index, kind, start, end, gain=0, loss=0, minutes=10.0):
    return CourseSection(
        index=index, kind=kind, start_km=start, end_km=end, distance_km=end - start,
        elevation_gain_m=gain, elevation_loss_m=loss, start_elevation_m=None, end_elevation_m=None,
        average_grade_percent=None, minutes=minutes, arrival_minutes=None, advice="",
    )


def test_terrain_merges_split_climbs_and_ranks_by_elevation():
    sections = [
        _section(1, "flat", 0, 2),
        _section(2, "climb", 2, 6, gain=320, minutes=30),   # montée découpée en deux
        _section(3, "climb", 6, 8, gain=240, minutes=25),
        _section(4, "descent", 8, 11, loss=300, minutes=18),
        _section(5, "climb", 11, 12, gain=60, minutes=8),    # trop petite : ignorée
        _section(6, "flat", 12, 14),
    ]
    terrain = build_course_terrain(race_name="Trail test", race_date=RACE_DATE, sections=sections)

    assert terrain is not None
    assert len(terrain.climbs) == 1
    climb = terrain.main_climb
    assert (climb.start_km, climb.end_km, climb.elevation_m, climb.minutes) == (2, 8, 560, 55)
    assert climb.grade_percent == 9.3
    assert terrain.long_climbs and terrain.long_descents
    assert terrain.main_descent.grade_percent == -10.0


def test_flat_course_has_no_terrain():
    sections = [_section(1, "flat", 0, 10), _section(2, "climb", 10, 11, gain=40)]
    assert build_course_terrain(race_name="Route", race_date=RACE_DATE, sections=sections) is None


def _terrain(climb_minutes=40, descent_minutes=20):
    return CourseTerrain(
        race_name="Trail test",
        race_date=RACE_DATE,
        climbs=(
            TerrainFeature("climb", 29, 31.2, 305, 13.9, climb_minutes),
            TerrainFeature("climb", 22, 26, 279, 7.0, 40),
        ),
        descents=(TerrainFeature("descent", 31, 34, 281, -9.0, descent_minutes),),
    )


def test_guidance_lists_climbs_and_grade_range():
    text = uphill_guidance(_terrain())
    assert "Trail test" in text
    assert "km 29 : 2,2 km à 14 %, environ 40 min" in text
    assert "entre 7 et 14 %" in text
    assert "entre 8 et 10 %" in downhill_guidance(_terrain())


def test_long_race_climbs_lengthen_uphill_reps_in_specific_phase():
    common = dict(stimulus=TrainingStimulus.UPHILL_THRESHOLD, available_minutes=50)
    usual = build_work_structure(phase=TrainingPhase.SPECIFIC, **common)
    specific = build_work_structure(phase=TrainingPhase.SPECIFIC, long_climbs=True, **common)
    base = build_work_structure(phase=TrainingPhase.BASE, long_climbs=True, **common)

    assert specific.intervals[0].total_work_seconds > usual.intervals[0].total_work_seconds
    assert specific.intervals[0].total_work_seconds >= 15 * 60
    # Hors développement / spécifique : structure habituelle.
    assert base == build_work_structure(phase=TrainingPhase.BASE, **common)


def test_long_race_descents_lengthen_downhill_reps():
    common = dict(stimulus=TrainingStimulus.DOWNHILL_SPECIFICITY, available_minutes=45)
    usual = build_work_structure(phase=TrainingPhase.BUILD, **common)
    longer = build_work_structure(phase=TrainingPhase.BUILD, long_descents=True, **common)
    assert longer.intervals[0].total_work_seconds > usual.intervals[0].total_work_seconds


def test_generator_targets_race_terrain_for_uphill_session():
    from dataclasses import replace

    from opencoach.planning.sessions.generator_port import SessionGenerationRequest
    from opencoach.planning.sessions.generators import DeterministicSessionGenerator
    from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
    from opencoach.planning.stimulus.training import (
        SpecificityLevel,
        SubstitutionPolicy,
        TrainingModality,
    )
    from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
    from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot

    intent = SessionIntent(
        primary_stimulus=TrainingStimulus.UPHILL_THRESHOLD,
        secondary_stimuli=(),
        importance=SessionIntentImportance.KEY,
        specificity=SpecificityLevel.HIGH,
        substitution=SubstitutionPolicy.FORBIDDEN,
        preferred_modalities=(),
        required_modalities=(TrainingModality.TRAIL_RUNNING,),
        duration_min_minutes=60,
        duration_max_minutes=75,
    )
    request = SessionGenerationRequest(
        phase=TrainingPhase.SPECIFIC,
        slot=WeeklySessionIntentSlot(
            slot_id="wednesday-key", day=Weekday.WEDNESDAY, intent=intent,
            fatigue_budget=FatigueBudget.HIGH, duration_available_minutes=75,
        ),
        target_load=400.0,
    )
    generator = DeterministicSessionGenerator()
    usual = generator.generate_session(request=request)
    specific = generator.generate_session(request=replace(request, course_terrain=_terrain()))

    assert "Trail test" not in usual.objective
    assert "Choisis une côte entre 7 et 14 %" in specific.objective
    assert specific.work_structure.intervals[0].total_work_seconds > usual.work_structure.intervals[0].total_work_seconds


def test_service_uses_next_race_gpx_or_its_figures():
    from datetime import datetime
    from uuid import uuid4

    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.models.race import Race
    from opencoach.database.models.race_course import RaceCourse
    from opencoach.services.course_terrain import load_course_terrain

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id, vma=15.0)
        db.add(profile)
        db.flush()

        # Parcours : 2 km de plat, 3 km à 10 %, 3 km de descente.
        points, distance, elevation = [], 0.0, 400.0
        for grade, length in ((0.0, 2000), (0.10, 3000), (-0.10, 3000)):
            for _ in range(int(length / 20)):
                points.append([45.0, 3.0 + distance / 1e5, distance, elevation])
                distance += 20
                elevation += 20 * grade
        points.append([45.0, 3.0 + distance / 1e5, distance, elevation])

        def add_race(name, day, priority, with_course=True, distance=8, gain=None):
            race = Race(
                id=uuid4(), athlete_profile_id=profile.id, date=day, name=name, location="",
                race_type="trail", priority=priority, distance_km=distance, elevation_gain_m=gain,
                status="planned", notes="",
            )
            db.add(race)
            db.flush()
            if with_course:
                db.add(RaceCourse(
                    race_id=race.id, athlete_profile_id=profile.id, file_name="x.gpx",
                    distance_km=8, elevation_gain_m=300, elevation_loss_m=300,
                    points=points, waypoints=[], created_at=datetime(2026, 12, 1),
                ))

        add_race("Préparation", date(2027, 1, 10), "training")
        add_race("Objectif", date(2027, 3, 1), "primary", with_course=False, distance=46, gain=1560)
        add_race("Trop loin", date(2028, 1, 1), "primary")
        db.flush()

        # Prochaine course avec trace GPX : on s'entraîne sur la trace,
        # même si l'objectif principal arrive plus tard.
        terrain = load_course_terrain(db, athlete_profile_id=profile.id, reference_date=date(2026, 12, 9))
        assert terrain is not None and terrain.race_name == "Préparation"
        assert terrain.main_climb.elevation_m == 300
        assert terrain.main_climb.minutes is not None
        assert terrain.estimate is None
        assert load_course_terrain(db, athlete_profile_id=uuid4(), reference_date=date(2026, 12, 9)) is None

        # Une fois la préparation passée, la prochaine course n'a pas de
        # trace : relief générique d'après ses km et son D+.
        generic = load_course_terrain(db, athlete_profile_id=profile.id, reference_date=date(2027, 1, 11))
        assert generic.race_name == "Objectif"
        assert generic.estimate is not None
        assert generic.climb_grade_range() == (6, 10)
    engine.dispose()


def test_generic_terrain_from_distance_and_elevation():
    from opencoach.planning.course_terrain import estimate_course_terrain

    terrain = estimate_course_terrain(
        race_name="Grand Trail", race_date=RACE_DATE, distance_km=46, elevation_gain_m=1560,
    )
    # 34 m/km, 4 montées d'environ 390 m : longues montées et descentes.
    assert terrain.estimate.climb_elevation_m == 390
    assert terrain.long_climbs and terrain.long_descents
    text = uphill_guidance(terrain)
    assert "sans trace GPX" in text and "entre 6 et 10 %" in text
    assert "descentes probables de 6 à 10 %" in downhill_guidance(terrain)

    # Peu vallonné : montées courtes, structures habituelles.
    rolling = estimate_course_terrain(race_name="Vallonné", race_date=RACE_DATE, distance_km=24, elevation_gain_m=300)
    assert rolling.climb_grade_range() == (4, 8)
    assert not rolling.long_climbs and not rolling.long_descents

    # Course sur route ou D+ inconnu : aucun relief spécifique.
    assert estimate_course_terrain(race_name="10 km", race_date=RACE_DATE, distance_km=10, elevation_gain_m=60) is None
    assert estimate_course_terrain(race_name="Marathon", race_date=RACE_DATE, distance_km=42, elevation_gain_m=300) is None
    assert estimate_course_terrain(race_name="?", race_date=RACE_DATE, distance_km=30, elevation_gain_m=None) is None


def test_long_run_guidance_terrain_and_rehearsal():
    from opencoach.planning.course_terrain import long_run_guidance

    text = long_run_guidance(_terrain(), rehearsal=True)
    assert "montées de 7 à 14 %" in text and "Répétition générale" in text
    assert "Répétition" not in long_run_guidance(_terrain())
    assert long_run_guidance(None, rehearsal=True).startswith("Répétition générale")
    assert long_run_guidance(None) is None


def test_generator_long_run_mentions_course_and_rehearsal():
    from dataclasses import replace

    from opencoach.planning.sessions.generator_port import SessionGenerationRequest
    from opencoach.planning.sessions.generators import DeterministicSessionGenerator
    from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
    from opencoach.planning.stimulus.training import (
        SpecificityLevel,
        SubstitutionPolicy,
        TrainingModality,
    )
    from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
    from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot

    intent = SessionIntent(
        primary_stimulus=TrainingStimulus.LONG_ENDURANCE,
        secondary_stimuli=(),
        importance=SessionIntentImportance.KEY,
        specificity=SpecificityLevel.HIGH,
        substitution=SubstitutionPolicy.FORBIDDEN,
        preferred_modalities=(),
        required_modalities=(TrainingModality.TRAIL_RUNNING,),
        duration_min_minutes=120,
        duration_max_minutes=150,
    )
    request = SessionGenerationRequest(
        phase=TrainingPhase.SPECIFIC,
        slot=WeeklySessionIntentSlot(
            slot_id="sunday-long", day=Weekday.SUNDAY, intent=intent,
            fatigue_budget=FatigueBudget.HIGH, duration_available_minutes=150,
        ),
        target_load=400.0,
    )
    generator = DeterministicSessionGenerator()
    usual = generator.generate_session(request=request)
    peak = generator.generate_session(
        request=replace(request, course_terrain=_terrain(), long_run_rehearsal=True)
    )

    assert "Trail test" not in usual.objective and "Répétition" not in usual.objective
    assert "montées de 7 à 14 %" in peak.objective
    assert "Répétition générale" in peak.objective
