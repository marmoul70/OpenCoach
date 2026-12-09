"""Séances et exercices favoris / à éviter, pris en compte par le moteur."""

from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.planning.sessions.prescription import intervals as iv
from opencoach.planning.sessions.prescription import strength as st
from opencoach.planning.sessions.variant_preferences import VariantPreferences, using_preferences
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.services.session_preferences import load_variant_preferences, set_preference


def _vo2max_names(weeks=12):
    names = []
    for week in range(1, weeks + 1):
        structure = iv._first_fitting_variant(
            stimulus=TrainingStimulus.VO2MAX,
            variants=iv._VO2MAX_BASE_VARIANTS,
            available_minutes=40,
            phase_week_index=week,
        )
        names.append(structure.description.split(" :")[0])
    return names


def test_variante_evitee_sort_de_la_rotation_et_favorite_revient_plus_souvent():
    neutral = _vo2max_names()
    assert any(name.startswith("30/30") for name in neutral)

    with using_preferences(VariantPreferences.of(favorites=["40/20"], avoided=["30/30"])):
        preferred = _vo2max_names()

    assert not any(name.startswith("30/30") for name in preferred)
    assert sum(name.startswith("40/20") for name in preferred) > sum(
        name.startswith("40/20") for name in neutral
    )


def test_exercices_favoris_toujours_presents_et_evites_retires():
    def names(week):
        return [
            exercise.name
            for exercise in st.build_strength_exercises(
                stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
                phase=TrainingPhase.BASE,
                available_minutes=15,
                phase_week_index=week,
            )
        ]

    with using_preferences(VariantPreferences.of(favorites=["Hip thrust"], avoided=["Squat gobelet"])):
        weeks = [names(week) for week in range(1, 7)]

    assert all(selection[0] == "Hip thrust" for selection in weeks)
    assert all("Squat gobelet" not in selection for selection in weeks)


def test_sans_preference_rotation_inchangee():
    with using_preferences(VariantPreferences()):
        assert _vo2max_names() == _vo2max_names()


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_enregistrement_des_preferences(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()

    assert set_preference(db, profile.id, "30/30", "avoid") == {"30/30": "avoid"}
    assert set_preference(db, profile.id, "30/30", "favorite") == {"30/30": "favorite"}
    set_preference(db, profile.id, "Pompes", "avoid")
    preferences = load_variant_preferences(db, profile.id)
    assert preferences.likes("30/30") and preferences.avoids("pompes")
    assert set_preference(db, profile.id, "30/30", None) == {"Pompes": "avoid"}
    with pytest.raises(ValueError):
        set_preference(db, profile.id, "30/30", "adore")
