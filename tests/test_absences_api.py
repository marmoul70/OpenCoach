"""Absences prévues : API, séances annulées, séances à retirer de la montre."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.absences import get_today
from opencoach.api.app import create_app
from opencoach.api.coaching.dependencies import get_athlete_constraint_planning_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, TrainingSession, User
from opencoach.database.repositories import SqlAthleteConstraintRepository
from opencoach.database.session import get_db

TODAY = date(2030, 3, 5)  # mardi


class _FakePlanningService:
    """Enregistre sans refaire la semaine."""

    def __init__(self, db):
        self.repository = SqlAthleteConstraintRepository(db)
        self.calls = []

    def save(self, *, athlete_profile_id, constraint, reference_date):
        self.calls.append(("save", constraint.availability))
        return self.repository.save_constraint(athlete_profile_id, constraint)

    def delete(self, *, athlete_profile_id, constraint_id, reference_date):
        self.calls.append(("delete", constraint_id))
        self.repository.delete_constraint(athlete_profile_id, constraint_id)


def _session(profile_id, day, *, title, coros=None, status="planned", type_="aerobic_easy"):
    return TrainingSession(
        id=uuid4(), athlete_profile_id=profile_id, date=day, type=type_, title=title,
        description="", duration_minutes=60, intensity="easy", status=status, coros_workout_id=coros,
    )


def _client():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    service = _FakePlanningService(db)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    app.dependency_overrides[get_athlete_constraint_planning_service] = lambda: service
    app.dependency_overrides[get_today] = lambda: TODAY
    return TestClient(app), db, profile, service, app


def test_absence_complete_annule_les_seances_et_signale_la_montre():
    client, db, profile, service, app = _client()
    db.add_all([
        _session(profile.id, TODAY + timedelta(days=3), title="Seuil", coros="w1", type_="threshold"),
        _session(profile.id, TODAY + timedelta(days=4), title="Endurance facile"),
        _session(profile.id, TODAY + timedelta(days=9), title="Après le retour"),
    ])
    db.commit()

    response = client.post("/api/absences", json={
        "start_date": (TODAY + timedelta(days=3)).isoformat(),
        "end_date": (TODAY + timedelta(days=6)).isoformat(),
        "kind": "travel",
        "note": "Vacances",
    })
    assert response.status_code == 201
    body = response.json()
    assert body["cancelled"] == 2
    assert body["remove_from_watch"] == [{"date": (TODAY + timedelta(days=3)).isoformat(), "title": "Seuil"}]
    assert service.calls == [("save", "unavailable")]
    statuses = {s.title: s.status for s in db.scalars(select(TrainingSession))}
    assert statuses == {"Seuil": "skipped", "Endurance facile": "skipped", "Après le retour": "planned"}

    [listed] = client.get("/api/absences").json()
    assert listed["kind"] == "travel" and listed["note"] == "Vacances" and listed["limited_minutes"] is None
    app.dependency_overrides.clear()


def test_un_peu_de_temps_garde_les_seances():
    client, db, profile, service, app = _client()
    db.add(_session(profile.id, TODAY + timedelta(days=3), title="Endurance facile"))
    db.commit()
    body = client.post("/api/absences", json={
        "start_date": (TODAY + timedelta(days=2)).isoformat(),
        "end_date": (TODAY + timedelta(days=5)).isoformat(),
        "kind": "work",
        "limited_minutes": 30,
    }).json()
    assert body["cancelled"] == 0 and body["limited_minutes"] == 30
    assert service.calls == [("save", "limited")]
    app.dependency_overrides.clear()


def test_validation_modification_et_suppression():
    client, db, profile, service, app = _client()
    bad = client.post("/api/absences", json={
        "start_date": TODAY.isoformat(), "end_date": (TODAY - timedelta(days=1)).isoformat(),
    })
    assert bad.status_code == 422
    past = client.post("/api/absences", json={
        "start_date": (TODAY - timedelta(days=5)).isoformat(), "end_date": (TODAY - timedelta(days=2)).isoformat(),
    })
    assert past.status_code == 422
    too_long = client.post("/api/absences", json={
        "start_date": TODAY.isoformat(), "end_date": (TODAY + timedelta(days=120)).isoformat(),
    })
    assert too_long.status_code == 422

    created = client.post("/api/absences", json={
        "start_date": (TODAY + timedelta(days=10)).isoformat(), "end_date": (TODAY + timedelta(days=12)).isoformat(),
    }).json()
    updated = client.put(f"/api/absences/{created['id']}", json={
        "start_date": (TODAY + timedelta(days=10)).isoformat(), "end_date": (TODAY + timedelta(days=14)).isoformat(),
        "kind": "family",
    }).json()
    assert updated["end_date"] == (TODAY + timedelta(days=14)).isoformat() and updated["kind"] == "family"
    assert client.delete(f"/api/absences/{created['id']}").status_code == 204
    assert client.get("/api/absences").json() == []
    assert client.delete(f"/api/absences/{uuid4()}").status_code == 404
    app.dependency_overrides.clear()



def test_absence_supprimee_ou_raccourcie_remet_les_seances():
    client, db, profile, service, app = _client()
    db.add_all([
        _session(profile.id, TODAY + timedelta(days=3), title="Seuil", coros="w1", type_="threshold"),
        _session(profile.id, TODAY + timedelta(days=4), title="Endurance facile"),
        _session(profile.id, TODAY + timedelta(days=5), title="Sortie longue", type_="long_run"),
        _session(profile.id, TODAY + timedelta(days=6), title="Annulée par moi", status="skipped"),
    ])
    db.commit()
    created = client.post("/api/absences", json={
        "start_date": (TODAY + timedelta(days=3)).isoformat(),
        "end_date": (TODAY + timedelta(days=6)).isoformat(),
    }).json()

    def statuses():
        db.expire_all()
        return {s.title: s.status for s in db.scalars(select(TrainingSession))}

    # Raccourcie au seul jeudi : la sortie longue revient, pas l'endurance.
    client.put(f"/api/absences/{created['id']}", json={
        "start_date": (TODAY + timedelta(days=4)).isoformat(),
        "end_date": (TODAY + timedelta(days=4)).isoformat(),
    })
    assert statuses() == {
        "Seuil": "skipped",  # déjà sur la montre : l'athlète a dû la retirer
        "Endurance facile": "skipped",
        "Sortie longue": "planned",
        "Annulée par moi": "skipped",
    }
    # Supprimée : tout revient, sauf l'annulation de l'athlète.
    assert client.delete(f"/api/absences/{created['id']}").status_code == 204
    assert statuses()["Endurance facile"] == "planned"
    assert statuses()["Annulée par moi"] == "skipped"
    restored = db.scalar(select(TrainingSession).where(TrainingSession.title == "Endurance facile"))
    assert "cancelled_by_absence" not in (restored.prescription or {})
    app.dependency_overrides.clear()

# --- Semaine en cours refaite : elle garde sa nature, et part de demain -------

from types import SimpleNamespace  # noqa: E402

from opencoach.coaching.constraint_planning import AthleteConstraintPlanningService  # noqa: E402
from opencoach.coaching.generation.context import WeeklyPlanningContextBuilder  # noqa: E402


class _Plans:
    def __init__(self, week_type):
        self.week_type = week_type

    def get_plan_for_week(self, athlete_profile_id, week_start):
        return SimpleNamespace(week_type=self.week_type) if self.week_type else None


def _recovery(week_type, *, fatigue, planning_date):
    fake = SimpleNamespace(weekly_plan_repository=_Plans(week_type), _fatigue_requires_recovery=lambda context: fatigue)
    return WeeklyPlanningContextBuilder._week_recovery(fake, athlete_profile_id=uuid4(), planning_date=planning_date, context=None)


def test_semaine_commencee_garde_son_type():
    today = date.today()
    # Semaine allégée décidée dimanche : la forme revenue ne la change pas.
    assert _recovery("recovery", fatigue=False, planning_date=today) is True
    assert _recovery("loading", fatigue=True, planning_date=today) is False
    # Pas encore de plan, ou semaine à venir (le dimanche) : décision du jour.
    assert _recovery(None, fatigue=True, planning_date=today) is True
    next_monday = today + timedelta(days=7 - today.weekday())
    assert _recovery("loading", fatigue=True, planning_date=next_monday) is True


class _Refresh:
    def __init__(self):
        self.dates = []

    def refresh(self, *, athlete_profile_id, reference_date, additional_context=()):
        self.dates.append(reference_date)


def test_la_semaine_est_refaite_a_partir_de_demain():
    refresh = _Refresh()
    service = AthleteConstraintPlanningService(repository=None, current_week_planning_service=refresh)
    service._refresh(athlete_profile_id=uuid4(), reference_date=date(2030, 3, 5), reason="test")
    assert refresh.dates == [date(2030, 3, 6)]
    # Dimanche : plus rien à refaire dans la semaine.
    service._refresh(athlete_profile_id=uuid4(), reference_date=date(2030, 3, 10), reason="test")
    assert refresh.dates == [date(2030, 3, 6)]
