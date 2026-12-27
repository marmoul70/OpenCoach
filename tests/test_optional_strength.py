"""Renfo en option : une seconde séance proposée, jamais imposée."""

from datetime import date, timedelta
from uuid import uuid4

from opencoach.coaching.optional_strength import WeekSession, suggest_optional_strength

MONDAY = date(2027, 1, 4)


def _week(*items):
    return [WeekSession(MONDAY + timedelta(days=offset), kind, programme) for offset, kind, programme in items]


BASE_WEEK = _week((1, "strength_lower_body", True), (1, "aerobic_easy", True), (3, "threshold", True), (6, "long_endurance", True))


def test_jour_calme_loin_du_renfo_et_des_grosses_seances():
    found = suggest_optional_strength(monday=MONDAY, today=MONDAY, sessions=BASE_WEEK)
    # Lundi et mercredi trop près du renfo, jeudi séance dure, samedi veille de sortie longue.
    assert found.day == MONDAY + timedelta(days=4)
    assert found.zones == ("upper", "core") and "haut du corps" in found.title
    assert found.minutes == 20


def test_rien_sans_renfo_au_programme_avec_une_course_ou_deja_ajoute():
    no_strength = [item for item in BASE_WEEK if not item.type.startswith("strength")]
    assert suggest_optional_strength(monday=MONDAY, today=MONDAY, sessions=no_strength) is None
    assert suggest_optional_strength(monday=MONDAY, today=MONDAY, sessions=BASE_WEEK, race_dates=[MONDAY + timedelta(days=6)]) is None
    added = [*BASE_WEEK, WeekSession(MONDAY + timedelta(days=4), "strength", False)]
    assert suggest_optional_strength(monday=MONDAY, today=MONDAY, sessions=added) is None


def test_jours_passes_et_bloques_ignores():
    assert suggest_optional_strength(monday=MONDAY, today=MONDAY + timedelta(days=5), sessions=BASE_WEEK) is None
    assert suggest_optional_strength(
        monday=MONDAY, today=MONDAY, sessions=BASE_WEEK, blocked=[MONDAY + timedelta(days=4)],
    ) is None


def test_renfo_tronc_au_programme_option_jambes():
    week = _week((4, "strength_core", True), (6, "long_endurance", True))
    found = suggest_optional_strength(monday=MONDAY, today=MONDAY, sessions=week)
    assert found.zones == ("legs",) and found.day in {MONDAY, MONDAY + timedelta(days=1)}


def test_routes_proposer_puis_ajouter(monkeypatch):
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    import opencoach.api.strength_generator as module
    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.models import TrainingSession as Row
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        for item in BASE_WEEK:
            db.add(Row(
                athlete_profile_id=profile.id, date=item.day, type=item.type, title=item.type, status="planned",
                sport_type="strength" if item.type.startswith("strength") else "running", duration_minutes=30,
                planning_key=f"{item.day}-{item.type}",
            ))
        db.commit()
        profile_id = profile.id

    def _db():
        with Session(engine) as db:
            yield db

    monkeypatch.setattr(module, "_today", lambda: MONDAY)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    try:
        http = TestClient(app)
        suggestion = http.get("/api/coach/strength/optional").json()["suggestion"]
        assert suggestion["date"] == "2027-01-08" and suggestion["zones"] == ["upper", "core"]
        created = http.post("/api/coach/strength/optional")
        assert created.status_code == 201, created.text
        with Session(engine) as db:
            row = db.get(Row, __import__("uuid").UUID(created.json()["id"]))
            assert row.planning_key is None and row.prescription["optional_strength"] is True
            assert row.date == date(2027, 1, 8) and row.title.startswith("Renfo en option")
        # Déjà ajoutée : plus de proposition, un second ajout est refusé.
        assert http.get("/api/coach/strength/optional").json()["suggestion"] is None
        assert http.post("/api/coach/strength/optional").status_code == 409
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
