"""E-mail en secours : seulement sans appareil abonné, messages importants, coupable par l'athlète."""

from __future__ import annotations

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.database.base import Base
from opencoach.database.models import PushSubscription, User
from opencoach.services import notification_email
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.push_notification import PushConfigurationError, PushNotificationService


@pytest.fixture
def db(monkeypatch):
    for name, value in {"HOST": "smtp.example.test", "PORT": "587", "USERNAME": "u", "PASSWORD": "p", "FROM_EMAIL": "coach@example.test"}.items():
        monkeypatch.setenv(f"SMTP_{name}", value)
    monkeypatch.delenv("OPENCOACH_VAPID_PRIVATE_KEY", raising=False)
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    yield session
    session.close()


@pytest.fixture
def sent(monkeypatch):
    messages: list[dict] = []
    monkeypatch.setattr(notification_email, "_deliver", lambda config, **message: messages.append(message))
    return messages


def _user(db) -> User:
    user = User(username="camille", email="camille@example.test", pin_hash="x", pin_salt="x", active=True)
    db.add(user)
    db.commit()
    return user


def _notify(db, user, kind):
    PushNotificationService(db).send_training_reminder(
        user_id=user.id, title="Ta séance de demain", body="Footing de 45 min.", url="/training", kind=kind,
    )


def test_e_mail_sans_appareil_pour_un_message_important(db, sent):
    user = _user(db)
    _notify(db, user, "tomorrow_session")
    assert len(sent) == 1
    assert sent[0]["recipient_email"] == "camille@example.test"
    assert sent[0]["subject"] == "OpenCoach · Ta séance de demain"
    assert "Footing de 45 min." in sent[0]["body"] and "Réglages → Notifications" in sent[0]["body"]


def test_pas_d_e_mail_pour_les_messages_du_quotidien(db, sent):
    user = _user(db)
    _notify(db, user, "morning_briefing")
    _notify(db, user, None)
    assert sent == []


def test_pas_d_e_mail_si_un_appareil_recoit(db, sent):
    user = _user(db)
    db.add(PushSubscription(user_id=user.id, endpoint="https://push.example.test/1", p256dh="k", auth="a"))
    db.commit()
    # Sans clé VAPID en test, l'envoi push échoue : seul compte qu'aucun e-mail ne soit parti.
    with pytest.raises(PushConfigurationError):
        _notify(db, user, "tomorrow_session")
    assert sent == []


def test_coupe_par_l_athlete_ou_sans_serveur(db, sent, monkeypatch):
    user = _user(db)
    update_preferences(db, user.id, {"email_fallback": False})
    _notify(db, user, "tomorrow_session")
    assert sent == []

    update_preferences(db, user.id, {"email_fallback": True})
    monkeypatch.delenv("SMTP_HOST")
    _notify(db, user, "tomorrow_session")
    assert sent == []


def test_un_echec_d_envoi_ne_bloque_pas_la_notification(db, monkeypatch):
    user = _user(db)

    def fail(config, **message):
        raise OSError("serveur injoignable")

    monkeypatch.setattr(notification_email, "_deliver", fail)
    _notify(db, user, "tomorrow_session")
    from opencoach.database.models import Notification

    assert db.query(Notification).count() == 1
