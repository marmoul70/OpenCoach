"""Ta montre et ton plan : lecture du calendrier COROS et écarts signalés."""

from __future__ import annotations

import json
from datetime import date

from opencoach.coaching.watch_calendar import SentSession, compare
from opencoach.integrations.coros.schedule import ScheduledWorkout, parse_training_schedule

TODAY = date(2027, 3, 10)  # mercredi

REPORT = (
    "Training Schedule\n========================\n\n"
    "2027-03-11\nEndurance facile\nStandalone workout (scheduled from the workout library)\nidInPlan: 38\n"
    "Distance: 8.28 km\nEstimated Time: 1:20:00\nLoad: 37 TL\nTo view or modify this workout, use "
    "queryScheduledWorkoutDetails then updateScheduledWorkout with this date and idInPlan. To reschedule or "
    "remove it, use the COROS app.\n\n"
    "2027-03-14\nSortie longue\nStandalone workout (scheduled from the workout library)\nidInPlan: 40\n"
    "Distance: 21.45 km\nEstimated Time: 1:58:04\nLoad: 252 TL\n"
    "Renforcement\nStandalone workout (scheduled from the workout library)\nidInPlan: 41\nEstimated Time: 30:00\n"
)


def _result(text: str) -> dict:
    # COROS emballe le rapport dans une chaîne JSON.
    return {"content": [{"type": "text", "text": json.dumps(text)}]}


def test_lit_chaque_seance_avec_son_jour_sa_duree_et_sa_distance():
    entries = parse_training_schedule(_result(REPORT))
    assert entries == [
        ScheduledWorkout(date(2027, 3, 11), "38", "Endurance facile", 4800, 8.28),
        ScheduledWorkout(date(2027, 3, 14), "40", "Sortie longue", 7084, 21.45),
        ScheduledWorkout(date(2027, 3, 14), "41", "Renforcement", 1800, None),
    ]


def _session(day, title, workout_id, minutes=80, status="planned", sync="synced"):
    return SentSession(day=day, title=title, status=status, minutes=minutes, workout_id=workout_id, sync_status=sync)


def test_tout_va_bien_quand_la_montre_suit_le_plan():
    watch = parse_training_schedule(_result(REPORT))
    sessions = [
        _session(date(2027, 3, 11), "Endurance facile", "38"),
        _session(date(2027, 3, 14), "Sortie longue", "40", minutes=110),
        _session(date(2027, 3, 14), "Renforcement", "41", minutes=30),
    ]
    assert compare(watch, sessions, TODAY) == []


def test_seance_deplacee_dans_opencoach_mais_pas_sur_la_montre():
    watch = [ScheduledWorkout(date(2027, 3, 11), "38", "Endurance facile", 4800)]
    gaps = compare(watch, [_session(date(2027, 3, 13), "Endurance facile", "38")], TODAY)
    assert [gap.kind for gap in gaps] == ["wrong_day"]
    assert "samedi 13 mars" in gaps[0].text and "jeudi 11 mars" in gaps[0].text


def test_duree_differente_sur_la_montre():
    watch = [ScheduledWorkout(date(2027, 3, 14), "40", "Sortie longue", 7200)]
    gaps = compare(watch, [_session(date(2027, 3, 14), "Sortie longue", "40", minutes=100)], TODAY)
    assert [gap.kind for gap in gaps] == ["duration"]
    assert "1 h 40 prévues, 2 h sur ta montre" in gaps[0].text
    # Une estimation proche n'est pas un écart.
    close = [ScheduledWorkout(date(2027, 3, 14), "40", "Sortie longue", 6300)]
    assert compare(close, [_session(date(2027, 3, 14), "Sortie longue", "40", minutes=100)], TODAY) == []


def test_ancienne_copie_et_seance_annulee_a_supprimer():
    watch = [
        ScheduledWorkout(date(2027, 3, 11), "38", "Endurance facile", 4800),
        ScheduledWorkout(date(2027, 3, 13), "45", "Endurance facile", 4800),
        ScheduledWorkout(date(2027, 3, 12), "39", "Seuil", 3600),
    ]
    sessions = [
        _session(date(2027, 3, 13), "Endurance facile", "45"),
        _session(date(2027, 3, 12), "Seuil", "39", status="skipped"),
    ]
    gaps = compare(watch, sessions, TODAY)
    assert [gap.kind for gap in gaps] == ["cancelled", "leftover"]
    assert "jeudi 11 mars" in gaps[1].text


def test_seance_disparue_de_la_montre_et_seances_non_concernees():
    sessions = [
        _session(date(2027, 3, 12), "Seuil", "39"),
        # Pas encore envoyée, ou au résultat incertain : rien à signaler.
        _session(date(2027, 3, 13), "Footing", None, sync=None),
        _session(date(2027, 3, 15), "Côtes", "50", sync="unknown"),
        # Passée : la montre n'a plus à l'avoir.
        _session(date(2027, 3, 8), "Footing", "30"),
    ]
    gaps = compare([], sessions, TODAY)
    assert [gap.kind for gap in gaps] == ["missing"]


def test_seance_de_la_montre_sans_lien_avec_le_plan_ignoree():
    watch = [ScheduledWorkout(date(2027, 3, 12), "70", "Plan COROS semaine 3", 3600)]
    assert compare(watch, [_session(date(2027, 3, 13), "Footing", "71")], TODAY)[0].kind == "missing"
    assert len(compare(watch, [_session(date(2027, 3, 13), "Footing", "71")], TODAY)) == 1


def test_meme_nom_meme_jour_pas_encore_note_comme_envoye():
    watch = [ScheduledWorkout(date(2027, 3, 12), "70", "Footing", 3600)]
    assert compare(watch, [_session(date(2027, 3, 12), "Footing", None, sync="pending")], TODAY) == []


# --- Service : lecture seule chez COROS, un seul message par ensemble d'écarts

from uuid import uuid4  # noqa: E402

import pytest  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from opencoach.database import models  # noqa: E402,F401
from opencoach.database.base import Base  # noqa: E402
from opencoach.database.models import AthleteProfile, IntegrationConnection, TrainingSession, User  # noqa: E402
from opencoach.services import watch_calendar_check  # noqa: E402


class Client:
    def __init__(self, text):
        self.text = text
        self.calls = []

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        return _result(self.text)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def profile(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    athlete = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(athlete)
    db.add(IntegrationConnection(athlete_profile_id=athlete.id, provider="coros", enabled=True, config={}))
    db.add(TrainingSession(
        athlete_profile_id=athlete.id, date=date(2027, 3, 13), type="aerobic_easy", sport_type="run",
        title="Endurance facile", description="", duration_minutes=80, intensity="easy", status="planned",
        coros_workout_id="38", coros_sync_status="synced",
    ))
    db.commit()
    return athlete


def test_previent_une_seule_fois_et_ne_fait_que_lire(db, profile, monkeypatch):
    sent = []
    monkeypatch.setattr(
        "opencoach.services.push_notification.PushNotificationService.send_training_reminder",
        lambda self, **kwargs: sent.append(kwargs),
    )
    client = Client(REPORT)  # la séance 38 est le jeudi 11 sur la montre, le samedi 13 au plan
    gaps = watch_calendar_check.check_watch_calendar(db, profile.id, today=TODAY, client=client)
    assert [gap.kind for gap in gaps] == ["wrong_day"]
    assert [name for name, _ in client.calls] == ["queryTrainingSchedule"]
    assert client.calls[0][1] == {"startDate": "20270310", "endDate": "20270317"}

    assert watch_calendar_check.notify_watch_gaps(db, profile.id, gaps) is True
    assert watch_calendar_check.notify_watch_gaps(db, profile.id, gaps) is False
    assert len(sent) == 1 and sent[0]["kind"] == "sync_errors" and sent[0]["title"] == "Ta montre n'est pas à jour"

    # Réglé : l'état est oublié, un nouvel écart sera de nouveau signalé.
    assert watch_calendar_check.notify_watch_gaps(db, profile.id, []) is False
    connection = db.scalar(select(IntegrationConnection))
    assert connection.config[watch_calendar_check.STATE_KEY] is None
    assert watch_calendar_check.notify_watch_gaps(db, profile.id, gaps) is True
    assert len(sent) == 2


def test_sans_coros_rien_n_est_lu(db, profile):
    db.scalar(select(IntegrationConnection)).enabled = False
    db.commit()
    assert watch_calendar_check.check_watch_calendar(db, profile.id, today=TODAY, client=Client(REPORT)) is None


def test_une_panne_de_coros_ne_bloque_rien(db, profile, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("COROS indisponible")

    monkeypatch.setattr(watch_calendar_check, "check_watch_calendar", broken)
    assert watch_calendar_check.check_and_notify_safely(db, profile.id) is None


def test_seance_faite_le_jour_meme_n_est_pas_une_ancienne_copie():
    # Séance faite ce matin, encore sur la montre ce soir : rien à signaler (faux « ancienne copie » du 2026-12-29).
    watch = [ScheduledWorkout(TODAY, "50", "Seuil en montée", 3600)]
    sessions = [_session(TODAY, "Seuil en montée", "50", minutes=60, status="completed")]
    assert compare(watch, sessions, TODAY) == []
