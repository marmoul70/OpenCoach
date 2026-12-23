"""Pass Prévention Santé : validité, alertes, route et dépense dans Budget."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import BudgetEntry, Notification, Race
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.planning.pps import UpcomingRace, expires_on, pps_alert, pps_state
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.pps import send_pps_alerts

# 10 h à Paris en hiver.
MORNING = datetime(2026, 12, 23, 9, 0, tzinfo=timezone.utc)
TODAY = date(2026, 12, 23)


def test_valable_douze_mois_a_compter_de_la_delivrance():
    assert expires_on(date(2026, 3, 10)) == date(2027, 3, 9)
    assert expires_on(date(2028, 2, 29)) == date(2029, 2, 28)
    assert expires_on(date(2026, 1, 1)) == date(2026, 12, 31)


def test_etat_et_courses_non_couvertes():
    races = [
        UpcomingRace("a", "Trail du Matin", date(2027, 1, 10)),
        UpcomingRace("b", "Course du Soir", date(2027, 2, 20)),
    ]
    state = pps_state(date(2026, 1, 15), TODAY, races)
    assert state.status == "soon"
    assert state.days_left == 22
    assert [race.id for race in state.uncovered] == ["b"]
    assert pps_state(date(2026, 12, 1), TODAY, races).status == "valid"
    assert pps_state(date(2025, 12, 1), TODAY, []).status == "expired"


def test_alertes_une_seule_fois_course_d_abord():
    race = UpcomingRace("a", "Trail du Matin", date(2027, 1, 10))
    state = pps_state(date(2026, 1, 10), TODAY, [race])
    first = pps_alert(state, TODAY, set())
    assert first is not None and first.title.startswith("PPS à renouveler avant Trail du Matin")
    second = pps_alert(state, TODAY, {first.key})
    assert second is not None and second.title == "Ton PPS expire bientôt"
    assert pps_alert(state, TODAY, {first.key, second.key}) is None
    week = pps_state(date(2025, 12, 28), TODAY, [])
    alert = pps_alert(week, TODAY, set())
    assert alert is not None and "moins d'une semaine" in alert.title and "dans 4 jours" in alert.body
    assert pps_alert(pps_state(date(2026, 6, 1), TODAY, []), TODAY, set()) is None
    # Expiré depuis longtemps : plus rien.
    assert pps_alert(pps_state(date(2025, 6, 1), TODAY, []), TODAY, set()) is None


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _athlete(db, issued_on):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille", pps_issued_on=issued_on)
    db.add(profile)
    db.commit()
    return user, profile


def test_notification_envoyee_une_fois_et_coupable(db):
    user, profile = _athlete(db, date(2026, 1, 20))
    _athlete(db, date(2026, 11, 1))
    assert send_pps_alerts(db, now=MORNING) == 1
    assert send_pps_alerts(db, now=MORNING.replace(hour=13)) == 0
    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.url == "/profile/documents"
    assert send_pps_alerts(db, now=MORNING.replace(hour=5)) == 0

    other, _ = _athlete(db, date(2026, 1, 25))
    update_preferences(db, other.id, {"pps": False})
    db.commit()
    assert send_pps_alerts(db, now=MORNING) == 0


def test_course_apres_la_fin_du_pps(db):
    _, profile = _athlete(db, date(2026, 6, 1))
    db.add(Race(athlete_profile_id=profile.id, date=date(2027, 1, 30), name="Trail du Matin", location="", race_type="trail", priority="B", distance_km=20))
    db.commit()
    # Course couverte (PPS valable jusqu'au 31 mai 2027) : rien.
    assert send_pps_alerts(db, now=MORNING) == 0

    _, late = _athlete(db, date(2025, 12, 30))
    db.add(Race(athlete_profile_id=late.id, date=date(2027, 2, 6), name="Course du Soir", location="", race_type="road", priority="B", distance_km=10))
    db.commit()
    assert send_pps_alerts(db, now=MORNING) == 1
    notification = db.scalars(select(Notification)).one()
    assert notification.title == "PPS à renouveler avant Course du Soir"
    assert "29 décembre 2026" in notification.body


def test_route_et_depense_de_5_euros():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        _, profile = _athlete(session, None)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        client = TestClient(app)

        assert client.get("/api/profile/pps").json() is None
        saved = client.put("/api/profile/pps", json={"number": " ABC123 ", "issued_on": "2026-03-10"}).json()
        assert saved["number"] == "ABC123"
        assert saved["expires_on"] == "2027-03-09"
        expenses = lambda: session.scalars(select(BudgetEntry)).all()  # noqa: E731
        [expense] = expenses()
        assert (expense.amount_cents, expense.category, str(expense.purchased_on)) == (500, "races", "2026-03-10")

        # Correction de la date : la dépense suit, pas de doublon.
        client.put("/api/profile/pps", json={"issued_on": "2026-03-12"})
        [expense] = expenses()
        assert str(expense.purchased_on) == "2026-03-12"
        # Même date renvoyée : rien de plus.
        client.put("/api/profile/pps", json={"issued_on": "2026-03-12", "renewal": True})
        assert len(expenses()) == 1
        # Nouveau PPS : nouvelle dépense.
        client.put("/api/profile/pps", json={"issued_on": "2026-12-20", "renewal": True})
        assert len(expenses()) == 2

        assert client.put("/api/profile/pps", json={"issued_on": "2099-01-01"}).status_code == 422
        assert client.delete("/api/profile/pps").status_code == 204
        assert client.get("/api/profile/pps").json() is None
        # Les dépenses restent dans Budget.
        assert len(expenses()) == 2
    engine.dispose()


def test_certificat_televerse_puis_telecharge():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.models import PpsCertificate
    from opencoach.database.session import get_db

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        _, profile = _athlete(session, None)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        client = TestClient(app)
        pdf = b"%PDF-1.7\n" + b"x" * 100

        # Pas de PPS : pas de certificat.
        assert client.put("/api/profile/pps/certificate", content=pdf).status_code == 409
        client.put("/api/profile/pps", json={"issued_on": "2026-03-10"})
        assert client.put("/api/profile/pps/certificate", content=b"<html>").status_code == 415

        saved = client.put("/api/profile/pps/certificate?file_name=mon pps.pdf", content=pdf)
        assert saved.json() == {"file_name": "mon pps.pdf", "content_type": "application/pdf", "size_bytes": len(pdf)}
        assert client.get("/api/profile/pps").json()["certificate"]["file_name"] == "mon pps.pdf"

        file = client.get("/api/profile/pps/certificate?download=true")
        assert file.content == pdf
        assert file.headers["content-type"] == "application/pdf"
        assert file.headers["content-disposition"] == "attachment; filename*=UTF-8''mon%20pps.pdf"
        assert client.get("/api/profile/pps/certificate").headers["content-disposition"].startswith("inline")

        # Une photo remplace le PDF.
        jpeg = b"\xff\xd8\xff\xe0" + b"y" * 50
        assert client.put("/api/profile/pps/certificate?file_name=photo.jpg", content=jpeg).json()["content_type"] == "image/jpeg"
        assert len(session.scalars(select(PpsCertificate)).all()) == 1

        assert client.delete("/api/profile/pps/certificate").status_code == 204
        assert client.get("/api/profile/pps/certificate").status_code == 404

        # Retirer le PPS retire aussi son certificat.
        client.put("/api/profile/pps/certificate", content=pdf)
        client.delete("/api/profile/pps")
        assert session.scalars(select(PpsCertificate)).all() == []
    engine.dispose()
