from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.authentication.user_credentials import verify_user_pin
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.session import get_db


def _setup(current="admin"):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    db = Session(engine)
    admin = User(id=uuid4(), email="admin@example.test", username="admin", active=True, is_admin=True)
    member = User(id=uuid4(), email="membre@example.test", username="membre", active=True, is_admin=False)
    db.add_all([admin, member])
    db.flush()
    db.add(AthleteProfile(id=uuid4(), user_id=admin.id, first_name="Ada", last_name="Admin"))
    db.add(AthleteProfile(id=uuid4(), user_id=member.id, first_name="Mona", last_name="Membre"))
    db.commit()

    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: (admin if current == "admin" else member).id
    return TestClient(app), db, admin, member


def test_admin_lists_deactivates_and_resets_pin():
    client, db, admin, member = _setup()

    accounts = client.get("/api/admin/accounts").json()
    assert [(item["username"], item["is_self"], item["first_name"]) for item in accounts] == [
        ("admin", True, "Ada"),
        ("membre", False, "Mona"),
    ]

    version = member.session_version
    response = client.patch(f"/api/admin/accounts/{member.id}", json={"active": False})
    assert response.status_code == 200
    assert response.json()["active"] is False
    db.refresh(member)
    assert member.session_version == version + 1

    assert client.patch(f"/api/admin/accounts/{member.id}", json={"active": True}).json()["active"] is True

    assert client.post(f"/api/admin/accounts/{member.id}/pin", json={"pin": "12345"}).status_code == 422
    assert client.post(f"/api/admin/accounts/{member.id}/pin", json={"pin": "246810"}).status_code == 200
    db.refresh(member)
    assert verify_user_pin("246810", pin_hash=member.pin_hash, pin_salt=member.pin_salt)
    assert member.session_version == version + 2


def test_admin_cannot_change_own_account_and_members_are_refused():
    client, _, admin, member = _setup()
    assert client.patch(f"/api/admin/accounts/{admin.id}", json={"active": False}).status_code == 409
    assert client.patch(f"/api/admin/accounts/{uuid4()}", json={"active": False}).status_code == 404

    client, _, _, member = _setup(current="member")
    assert client.get("/api/admin/accounts").status_code == 403
    assert client.post(f"/api/admin/accounts/{member.id}/pin", json={"pin": "246810"}).status_code == 403


def test_admin_edits_account_identity():
    client, db, admin, member = _setup()
    payload = {"first_name": "Monique", "last_name": "Martin", "email": "Monique@Example.test", "username": "MoMartin"}

    response = client.put(f"/api/admin/accounts/{member.id}", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert (body["first_name"], body["email"], body["username"]) == ("Monique", "monique@example.test", "momartin")

    clash = {**payload, "username": "admin"}
    assert client.put(f"/api/admin/accounts/{member.id}", json=clash).status_code == 409
    assert client.put(f"/api/admin/accounts/{member.id}", json={**payload, "username": "a b"}).status_code == 422
    assert client.put(f"/api/admin/accounts/{admin.id}", json=payload).status_code == 409


def test_admin_deletes_account_and_all_its_data():
    from datetime import date, datetime

    from sqlalchemy import event, func, select, text

    from opencoach.database.models import (
        Activity,
        ActivityEquipmentAssignment,
        IntegrationConnection,
        Notification,
        Race,
        Shoe,
    )

    client, db, admin, member = _setup()
    engine = db.get_bind()
    event.listen(engine, "connect", lambda connection, _: connection.execute("PRAGMA foreign_keys=ON"))
    db.execute(text("PRAGMA foreign_keys=ON"))

    def add_data(user):
        profile = user.athlete_profile
        activity = Activity(
            id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(uuid4()),
            name="Sortie", sport_type="Trail", start_at=datetime(2026, 12, 1, 8),
        )
        shoe = Shoe(id=f"shoe-{user.username}", athlete_profile_id=profile.id, model="X", brand="Y", active=True,
                    category="trail", preferred=False, distance_km=0, baseline_distance_km=0,
                    mileage_reference_at=datetime(2026, 1, 1))
        db.add_all([activity, shoe])
        db.flush()
        db.add(ActivityEquipmentAssignment(athlete_profile_id=profile.id, activity_id=activity.id, shoe_id=shoe.id,
                                           distance_km=10, assignment_source="manual"))
        db.add(Race(athlete_profile_id=profile.id, date=date(2027, 2, 6), name="Trail", location="Montclair",
                    race_type="trail", priority="primary", distance_km=20, status="planned", activity_id=activity.id))
        db.add(IntegrationConnection(id=uuid4(), athlete_profile_id=profile.id, provider="coros", enabled=True, config={}))
        db.add(Notification(user_id=user.id, title="Coucou", body="", category="training"))
        db.commit()

    add_data(admin)
    add_data(member)

    assert client.delete(f"/api/admin/accounts/{admin.id}").status_code == 409
    assert client.delete(f"/api/admin/accounts/{member.id}").status_code == 204

    db.expire_all()
    assert db.get(User, member.id) is None
    for model in (AthleteProfile, Activity, Shoe, Race, IntegrationConnection, Notification):
        assert db.scalar(select(func.count()).select_from(model)) == 1, model
    assert db.execute(text("PRAGMA foreign_key_check")).all() == []
    assert client.delete(f"/api/admin/accounts/{member.id}").status_code == 404


def test_taches_planifiees_reservees_a_l_admin(monkeypatch):
    from opencoach.api import tasks

    monkeypatch.setattr(tasks, "_list_opencoach_timers", lambda: [])
    client, _, _, _ = _setup()
    assert client.get("/api/system/tasks").json() == {"tasks": [], "count": 0}

    client, _, _, _ = _setup(current="member")
    assert client.get("/api/system/tasks").status_code == 403


def test_admin_right_can_be_granted_and_removed():
    client, db, admin, member = _setup()
    url = f"/api/admin/accounts/{member.id}/admin"

    assert client.put(url, json={"is_admin": True}).json()["is_admin"] is True
    db.refresh(member)
    assert member.is_admin is True
    # Un administrateur ne se supprime pas : le droit se retire d'abord.
    assert client.delete(f"/api/admin/accounts/{member.id}").status_code == 409
    assert client.put(url, json={"is_admin": False}).json()["is_admin"] is False

    # Jamais sur soi-même : il reste toujours un administrateur.
    assert client.put(f"/api/admin/accounts/{admin.id}/admin", json={"is_admin": False}).status_code == 409

    member.active = False
    db.commit()
    assert client.put(url, json={"is_admin": True}).status_code == 409


def test_member_cannot_grant_admin_right():
    client, db, _, member = _setup(current="member")
    assert client.put(f"/api/admin/accounts/{member.id}/admin", json={"is_admin": True}).status_code == 403
    db.refresh(member)
    assert member.is_admin is False
