"""Souvenir de l'année : contenu de l'e-mail, images et envoi du 31 décembre."""

import struct
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach import email_service
from opencoach.coaching.relief_image import relief_png
from opencoach.coaching.season_review import SeasonRace, SeasonRun, build_season_review
from opencoach.coaching.year_souvenir import build_souvenir, climb_comparison
from opencoach.database.base import Base
from opencoach.database.models import Activity, Notification
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services import year_souvenir as service
from opencoach.services.mail_settings import save_smtp_config
from opencoach.services.notification_preferences import update_preferences

# 18 h 05 à Paris le 31 décembre.
EVENING = datetime(2026, 12, 31, 17, 5, tzinfo=timezone.utc)


def _review(races=(), today=date(2026, 12, 31), runs=None):
    if runs is None:
        runs = [SeasonRun(date(2026, 1, 5) + timedelta(weeks=week), "Footing", 20, 500, 120) for week in range(40)]
    return build_season_review(year=2026, today=today, runs=runs, previous_runs=[], races=list(races))


def test_contenu_de_l_email():
    race = SeasonRace(date(2026, 5, 17), "Trail <des> Lacs", 34, 2100, 320)
    souvenir = build_souvenir(_review([race]), first_name="Camille", longest_profile=[300.0, 900.0, 400.0])
    assert souvenir.subject == "Ton année 2026 : 800 km"
    assert souvenir.text.startswith("Salut Camille,")
    for expected in ("800 km", "20 000 m", "4,2 fois le mont Blanc", "40 semaines", "Trail <des> Lacs", "5 h 20", "Bonne année 2027"):
        assert expected in souvenir.text
    # Nom de course échappé, images reprises par la page.
    assert "Trail &lt;des&gt; Lacs" in souvenir.html and "<des>" not in souvenir.html
    assert set(souvenir.images) == {"relief", "profil"}
    assert all(f"cid:{name}" in souvenir.html for name in souvenir.images)


def test_apercu_en_cours_d_annee_et_annee_a_une_seule_sortie():
    souvenir = build_souvenir(_review(today=date(2026, 6, 1), runs=[SeasonRun(date(2026, 3, 1), "Footing", 8, 20, 50)]))
    assert "à ce jour" in souvenir.text
    assert "Bonne année" not in souvenir.text
    assert "Tu as grimpé" not in souvenir.text and "Sans t'arrêter" not in souvenir.text


def test_denivele_ramene_a_un_sommet():
    assert climb_comparison(9612) == "C'est 2 fois le mont Blanc depuis la mer."
    assert climb_comparison(990) == "C'est 3 fois la tour Eiffel."
    assert climb_comparison(200) == ""


@pytest.mark.parametrize("values", [[], [5.0], [0.0, 0.0], [1.0, 80.0, 2.0] * 20])
def test_image_toujours_lisible(values):
    image = relief_png(values, width=120, height=80, until=0.5, flags=(0.0, 0.4, 1.0))
    assert image.startswith(b"\x89PNG")
    assert struct.unpack(">II", image[16:24]) == (120, 80)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def outbox(monkeypatch):
    messages = []
    monkeypatch.setattr(email_service, "send_email", lambda config, **message: messages.append(message))
    return messages


def _athlete(db, outing=True):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()
    if outing:
        db.add(Activity(
            id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(uuid4()), sport_type="Trail",
            name="Trail", start_at=datetime(2026, 5, 1, 8), distance_m=20000.0, elapsed_time_seconds=7200,
            moving_time_seconds=7200, elevation_gain_m=500.0,
        ))
    db.commit()
    return user


def _mail_server(db):
    save_smtp_config(
        db, host="smtp.example.test", port=587, security="none", username=None, password=None,
        from_email="coach@example.test", from_name="OpenCoach",
    )


def test_envoye_une_seule_fois(db, outbox):
    _mail_server(db)
    user = _athlete(db)
    _athlete(db, outing=False)
    assert service.send_year_souvenirs(db, now=EVENING) == 1
    assert service.send_year_souvenirs(db, now=EVENING + timedelta(minutes=15)) == 0
    assert service.send_year_souvenirs(db, now=EVENING + timedelta(hours=17)) == 0
    [message] = outbox
    assert message["recipient_email"] == user.email
    assert "relief" in message["images"]
    [notification] = db.scalars(select(Notification)).all()
    assert (notification.title, notification.url) == ("Ton année 2026", "/season")


def test_hors_de_la_fenetre(db, outbox):
    _mail_server(db)
    _athlete(db)
    for moment in (EVENING - timedelta(hours=1), EVENING - timedelta(days=1), EVENING + timedelta(days=2)):
        assert service.send_year_souvenirs(db, now=moment) == 0
    assert outbox == []


def test_echec_puis_nouvel_essai_le_lendemain(db, outbox, monkeypatch, capsys):
    _mail_server(db)
    _athlete(db)

    def refuse(config, **message):
        raise TimeoutError

    with monkeypatch.context() as patch:
        patch.setattr(email_service, "send_email", refuse)
        assert service.send_year_souvenirs(db, now=EVENING) == 0
    assert "[AVERTISSEMENT]" in capsys.readouterr().out
    assert db.scalars(select(Notification)).all() == []
    # Le 1er janvier au matin : toujours l'année écoulée.
    assert service.send_year_souvenirs(db, now=EVENING + timedelta(hours=16)) == 1
    assert outbox[0]["subject"].startswith("Ton année 2026")


def test_coupe_dans_les_reglages(db, outbox):
    _mail_server(db)
    user = _athlete(db)
    update_preferences(db, user.id, {"year_souvenir": False})
    assert service.send_year_souvenirs(db, now=EVENING) == 0
    assert outbox == []


def test_sans_serveur_d_emails_la_notification_part_quand_meme(db, outbox, monkeypatch):
    monkeypatch.setattr("opencoach.services.mail_settings.environment_config", lambda: None)
    _athlete(db)
    assert service.send_year_souvenirs(db, now=EVENING) == 1
    assert outbox == []
    assert "boîte mail" not in db.scalar(select(Notification)).body


def test_message_avec_images(monkeypatch):
    from opencoach.services.mail_settings import SmtpConfig

    sent = []

    class FakeSmtp:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return None

        def ehlo(self):
            return None

        def send_message(self, message):
            sent.append(message)

    monkeypatch.setattr(email_service, "_connect", lambda config: FakeSmtp())
    email_service.send_email(
        SmtpConfig("smtp.example.test", 25, "none", None, None, "coach@example.test", "OpenCoach"),
        recipient_email="athlete@example.test", subject="Objet", body="Texte",
        html='<img src="cid:relief">', images={"relief": relief_png([1.0, 2.0], width=40, height=90)},
    )
    [message] = sent
    assert message.get_body(("plain",)).get_content().strip() == "Texte"
    assert "cid:relief" in message.get_body(("html",)).get_content()
    [image] = [part for part in message.walk() if part.get_content_type() == "image/png"]
    assert image["Content-ID"] == "<relief>"


def test_api_recevoir_par_email(monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from opencoach.api import season_review as api
    from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
    from opencoach.database.session import get_db
    from opencoach.services.mail_settings import MailNotConfiguredError

    user = User(id=uuid4(), email="athlete@example.test")

    class FakeDb:
        def get(self, model, key):
            return user

    calls = []
    app = FastAPI()
    app.include_router(api.router)
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: uuid4()
    app.dependency_overrides[get_current_user_id] = lambda: user.id
    app.dependency_overrides[get_db] = FakeDb
    import contextlib

    from opencoach.services import background, mail_settings

    configured = {"ok": True}

    def smtp(db):
        if not configured["ok"]:
            raise MailNotConfiguredError("x")

    monkeypatch.setattr(mail_settings, "load_smtp_config", smtp)
    monkeypatch.setattr(background, "session_factory", lambda db: contextlib.nullcontext)
    monkeypatch.setattr(api, "send_souvenir", lambda db, **options: calls.append(options))
    client = TestClient(app)
    sent = client.post("/api/season-review/email?year=2025")
    assert sent.status_code == 202 and sent.json()["status"] == "done"
    assert sent.json()["result"]["message"] == "Envoyé à athlete@example.test."
    assert (calls[0]["recipient"], calls[0]["year"]) == ("athlete@example.test", 2025)

    configured["ok"] = False
    assert client.post("/api/season-review/email").status_code == 409
    configured["ok"] = True
    for error, message in ((service.NothingToShowError("Aucune sortie"), "Aucune sortie"), (TimeoutError(), None)):
        def fail(db, *, raised=error, **options):
            raise raised

        monkeypatch.setattr(api, "send_souvenir", fail)
        job = client.post("/api/season-review/email").json()
        assert job["status"] == "error" and job["message"]
        if message:
            assert job["message"] == message
