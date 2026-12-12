"""Types de notifications coupés par l'athlète."""

from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database.base import Base
from opencoach.database.models import Notification, User
from opencoach.services.notification_preferences import notification_enabled, update_preferences
from opencoach.services.push_notification import PushNotificationService


def _db():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test", username="athlete", active=True)
    db.add(user)
    db.commit()
    return db, user


def test_disabled_kind_is_neither_stored_nor_sent():
    db, user = _db()
    push = PushNotificationService(db)
    assert notification_enabled(db, user.id, "monthly_summary") is True

    update_preferences(db, user.id, {"monthly_summary": False, "inconnu": False})
    assert notification_enabled(db, user.id, "monthly_summary") is False
    assert user.notification_preferences == {"monthly_summary": False}

    report = push.send_training_reminder(user_id=user.id, title="Bilan de novembre", body="", url="/", kind="monthly_summary")
    assert report.persisted is False
    assert db.scalar(select(func.count()).select_from(Notification)) == 0

    push.send_training_reminder(user_id=user.id, title="Ce matin", body="", url="/", kind="morning_briefing")
    assert db.scalar(select(func.count()).select_from(Notification)) == 1


def test_preferences_api():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_user_id
    from opencoach.database.session import get_db

    db, user = _db()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.id
    client = TestClient(app)

    kinds = client.get("/api/notifications/preferences").json()["kinds"]
    assert {kind["key"] for kind in kinds} >= {"morning_briefing", "weather_alerts", "sync_errors"}
    assert all(kind["enabled"] for kind in kinds)

    response = client.put("/api/notifications/preferences", json={"weather_alerts": False})
    assert response.status_code == 200
    assert next(kind for kind in response.json()["kinds"] if kind["key"] == "weather_alerts")["enabled"] is False


def test_backup_alert_is_offered_to_admins_only():
    from opencoach.services.notification_preferences import visible_kinds

    db, user = _db()
    assert "backup_errors" not in {kind.key for kind in visible_kinds(db, user.id)}
    assert notification_enabled(db, user.id, "backup_errors") is False

    user.is_admin = True
    db.commit()
    assert "backup_errors" in {kind.key for kind in visible_kinds(db, user.id)}
    assert notification_enabled(db, user.id, "backup_errors") is True
    update_preferences(db, user.id, {"backup_errors": False})
    assert notification_enabled(db, user.id, "backup_errors") is False
