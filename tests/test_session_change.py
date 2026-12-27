"""Déplacer, inverser ou annuler une séance quand ça ne va pas."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import opencoach.api.session_change as api
from opencoach.api.app import create_app
from opencoach.api.profile import get_profile_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import (
    AthleteConstraint,
    AthleteProfile,
    Race,
    TrainingSession,
    User,
)
from opencoach.database.repositories.sql_daily_adaptation import SqlDailyAdaptationRepository
from opencoach.database.repositories.sql_daily_checkin import SqlDailyCheckInRepository
from opencoach.database.session import get_db
from opencoach.coaching.daily_adaptation import CoachAdaptationProposal
from opencoach.coaching.daily_checkin import AthleteDailyCheckIn
from opencoach.models import AthleteProfile as Athlete

MONDAY = date(2026, 12, 14)


def day(offset):
    return MONDAY + timedelta(days=offset)


class Env:
    def __init__(self, monkeypatch):
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(engine)
        self.db = Session(engine)
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        self.db.add(user)
        self.db.flush()
        self.profile = AthleteProfile(id=uuid4(), user_id=user.id)
        self.db.add(self.profile)
        self.db.commit()
        self.today = MONDAY
        self.pushed = []
        self.push_error = None
        self.push_result = None

        def push(session_id, payload, athlete_profile_id, db):
            if self.push_error:
                raise self.push_error
            self.pushed.append(session_id)
            return self.push_result

        monkeypatch.setattr(api, "push_training_session_to_coros", push)
        self.athlete = athlete = Athlete()
        athlete.training.available_days = [0, 1, 2, 3, 4, 5, 6]

        class Profiles:
            def get_profile(self):
                return athlete

        app = create_app()
        app.dependency_overrides[get_db] = lambda: self.db
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: self.profile.id
        app.dependency_overrides[get_profile_service] = Profiles
        app.dependency_overrides[api.get_today] = lambda: self.today
        self.client = TestClient(app)

    def add(self, offset, type_="threshold", title="Seuil", minutes=60, **values):
        row = TrainingSession(
            id=uuid4(), athlete_profile_id=self.profile.id, date=day(offset), type=type_,
            title=title, description="", duration_minutes=minutes,
            intensity="hard" if type_ == "threshold" else "easy",
            **{"sport_type": "Run", "status": "planned", "prescription": {"blocks": []}, **values},
        )
        self.db.add(row)
        self.db.commit()
        return row

    def checkin(self, **values):
        saved = SqlDailyCheckInRepository(self.db).save(
            self.profile.id,
            AthleteDailyCheckIn(**{"date": self.today, "energy_rating": 5, "pain_wellness_rating": 5, **values}),
        )
        SqlDailyAdaptationRepository(self.db).save(
            self.profile.id,
            CoachAdaptationProposal(checkin_id=saved.id, reason="r", recommendation="r"),
        )
        return saved

    def options(self, row):
        response = self.client.get(f"/api/training-sessions/{row.id}/change-options")
        assert response.status_code == 200, response.text
        return response.json()["options"]

    def change(self, row, **payload):
        return self.client.post(f"/api/training-sessions/{row.id}/change", json=payload)


@pytest.fixture
def env(monkeypatch):
    value = Env(monkeypatch)
    yield value
    value.db.close()


def summary(options):
    return [(item["kind"], item["date"]) for item in options]


def test_pas_en_forme_seulement_inverser_avec_plus_facile(env):
    hard = env.add(0)
    env.add(1, "aerobic_easy", "Footing", 45)
    env.add(3, "long_endurance", "Sortie longue", 120)
    env.checkin(energy_rating=2)

    options = env.options(hard)

    assert summary(options) == [("exchange", day(1).isoformat())]
    assert options[0]["recommended"] is True
    assert options[0]["other"]["title"] == "Footing"
    # Un jour libre n'est pas un choix tant que l'athlète est disponible.
    assert env.change(hard, action="move", target_date=day(2).isoformat()).status_code == 409


def test_malade_annuler_est_conseille(env):
    hard = env.add(0)
    env.add(1, "aerobic_easy", "Footing", 45)
    env.checkin(illness=True)

    data = env.client.get(f"/api/training-sessions/{hard.id}/change-options").json()

    assert data["cancel_recommended"] is True
    assert [item["recommended"] for item in data["options"]] == [False]
    assert any("capable" in text for text in data["options"][0]["warnings"])


def test_indisponible_seulement_deplacer(env):
    hard = env.add(0)
    env.add(1, "aerobic_easy", "Footing", 45)
    env.add(3, "long_endurance", "Sortie longue", 120)
    env.checkin(unavailable=True)

    options = env.options(hard)

    assert summary(options) == [
        ("move", day(offset).isoformat()) for offset in (2, 4, 5, 6)
    ]
    assert [item["date"] for item in options if item["recommended"]] == [day(5).isoformat()]
    assert "Grosse séance le lendemain." in options[0]["warnings"]


def test_footing_jamais_inverse_avec_plus_dur(env):
    easy = env.add(0, "aerobic_easy", "Footing", 45)
    env.add(1)
    env.add(2, "aerobic_easy", "Footing long", 60)
    env.add(3, "recovery", "Récupération", 30)

    assert [item["date"] for item in env.options(easy) if item["kind"] == "exchange"] == [day(3).isoformat()]


def test_jours_indisponibles_et_course_ecartes(env):
    hard = env.add(0)
    env.db.add(AthleteConstraint(
        id=uuid4(), athlete_profile_id=env.profile.id, start_date=day(1), end_date=day(2),
        constraint_type="travel", availability="unavailable",
        running_allowed=False, cross_training_allowed=False,
    ))
    env.db.add(Race(
        id=uuid4(), athlete_profile_id=env.profile.id, name="Trail", date=day(5),
        location="Ici", race_type="trail", distance_km=20, priority="A", status="planned",
    ))
    env.db.commit()
    env.checkin(unavailable=True)

    # Vendredi est la veille de la course : pas de grosse séance.
    assert [item["date"] for item in env.options(hard)] == [day(3).isoformat(), day(6).isoformat()]


def test_semaine_suivante_proposee_seulement_si_planifiee(env):
    env.today = day(6)
    env.checkin(unavailable=True)
    long_run = env.add(6, "long_endurance", "Sortie longue", 120)
    assert env.options(long_run) == []

    env.add(8, "aerobic_easy", "Footing", 45)
    assert summary(env.options(long_run))[0] == ("move", day(7).isoformat())


def test_deplacer_met_la_montre_a_jour_et_clot_la_decision(env):
    hard = env.add(0, coros_workout_id="7", coros_sync_status="synced", coros_scheduled_date=day(0))
    checkin = env.checkin(unavailable=True)

    response = env.change(hard, action="move", target_date=day(2).isoformat())

    assert response.status_code == 200, response.text
    assert response.json()["watch_updated"] == ["Seuil"]
    env.db.refresh(hard)
    assert hard.date == day(2)
    assert hard.prescription == {"athlete_move": day(0).isoformat(), "blocks": []}
    assert env.pushed == [hard.id]
    decision = SqlDailyAdaptationRepository(env.db).get_for_checkin(env.profile.id, checkin.id)
    assert decision.decision.value == "accepted"


def test_inverser_echange_les_deux_jours(env):
    hard = env.add(0)
    easy = env.add(1, "aerobic_easy", "Footing", 45)

    response = env.change(hard, action="move", target_date=day(1).isoformat())

    assert response.json()["other"]["title"] == "Footing"
    env.db.refresh(hard)
    env.db.refresh(easy)
    assert (hard.date, easy.date) == (day(1), day(0))
    assert env.pushed == []


def test_coros_en_panne_le_plan_change_quand_meme(env):
    hard = env.add(0, coros_workout_id="7", coros_sync_status="synced")
    env.checkin(unavailable=True)
    env.push_error = RuntimeError("COROS indisponible")

    response = env.change(hard, action="move", target_date=day(2).isoformat())

    assert response.status_code == 200
    assert response.json()["watch_manual"] == ["Seuil"]
    env.db.refresh(hard)
    assert hard.date == day(2)


def test_deplacer_dit_de_supprimer_l_ancienne_copie_coros(env):
    hard = env.add(0, coros_workout_id="7", coros_sync_status="synced", coros_scheduled_date=day(0))
    env.checkin(unavailable=True)
    env.push_result = {"status": "synced", "remove_from_watch": {"date": day(0).isoformat(), "title": "Seuil"}}

    response = env.change(hard, action="move", target_date=day(2).isoformat())

    assert response.status_code == 200, response.text
    assert response.json()["watch_remove"] == [{"title": "Seuil", "date": day(0).isoformat()}]


def test_annuler(env):
    hard = env.add(0, coros_workout_id="7", coros_sync_status="synced")

    response = env.change(hard, action="cancel")

    assert response.json()["watch_manual"] == ["Seuil"]
    env.db.refresh(hard)
    assert hard.status == "skipped"
    assert env.change(hard, action="cancel").status_code == 409


def test_jour_impossible_refuse(env):
    hard = env.add(0)
    env.add(1)

    assert env.change(hard, action="move", target_date=day(1).isoformat()).status_code == 409
    assert env.change(hard, action="move").status_code == 422
    assert env.client.get(f"/api/training-sessions/{uuid4()}/change-options").status_code == 404


# --- Page d'une séance : organiser sa semaine (mode « plan ») ------------


def plan_options(env, row):
    response = env.client.get(f"/api/training-sessions/{row.id}/change-options?mode=plan")
    assert response.status_code == 200, response.text
    return response.json()["options"]


def test_plan_jours_libres_et_inversions_sans_condition_de_forme(env):
    footing = env.add(1, "aerobic_easy", "Footing", 45)
    env.add(3, title="Seuil", coros_workout_id="77", coros_sync_status="synced")

    options = plan_options(env, footing)

    assert ("exchange", day(3).isoformat()) in summary(options)
    assert [item["date"] for item in options if item["kind"] == "move"] == [
        # Pas de footing en plus le jour du seuil : on inverse seulement.
        day(offset).isoformat() for offset in (0, 2, 4, 5, 6)
    ]
    assert sum(item["recommended"] for item in options) == 1

    response = env.change(
        footing, action="move", target_date=day(3).isoformat(), mode="plan", kind="exchange"
    )
    assert response.status_code == 200
    assert response.json()["other"]["title"] == "Seuil"
    assert response.json()["watch_updated"] == ["Seuil"]


def test_plan_renforcement_le_jour_du_footing_pas_du_fractionne(env):
    strength = env.add(0, "strength_lower_body", "Renfo", 40, sport_type="Strength")
    env.add(2, "aerobic_easy", "Footing", 45)
    env.add(4, "vo2max", "VMA", 50)

    options = plan_options(env, strength)
    moves = {item["date"]: item for item in options if item["kind"] == "move"}

    assert moves[day(2).isoformat()]["planned_types"] == ["aerobic_easy"]
    assert day(4).isoformat() not in moves
    assert moves[day(1).isoformat()]["planned_types"] == []
    # La veille du fractionné, le renforcement est mal placé.
    assert moves[day(3).isoformat()]["score"] < 50 < moves[day(2).isoformat()]["score"]
    assert moves[day(3).isoformat()]["warnings"] == ["Grosse séance le lendemain."]

    # Ajoutée au footing, sans le déplacer.
    result = env.change(
        strength, action="move", target_date=day(2).isoformat(), mode="plan", kind="move"
    ).json()
    assert result["other"] is None
    assert result["session"]["date"] == day(2).isoformat()


def test_plan_le_jour_conseille_a_la_meilleure_note(env):
    options = plan_options(env, env.add(1))
    best = max(item["score"] for item in options)
    assert [item["score"] for item in options if item["recommended"]] == [best]
    assert all(1 <= item["score"] <= 100 for item in options)


def test_plan_seance_envoyee_a_coros_deplacable(env):
    hard = env.add(2, coros_workout_id="77", coros_sync_status="synced")

    response = env.change(hard, action="move", target_date=day(4).isoformat(), mode="plan")

    assert response.status_code == 200
    assert response.json()["watch_updated"] == ["Seuil"]
    assert env.pushed == [hard.id]


def test_plan_grosses_seances_voisines_signalees_des_deux_cotes(env):
    hard = env.add(1)
    env.add(4, "long_endurance", "Sortie longue", 120)
    env.add(5, "vo2max", "VMA", 50)

    options = {item["date"]: item for item in plan_options(env, hard)}

    assert options[day(2).isoformat()]["warnings"] == []
    assert options[day(3).isoformat()]["warnings"] == ["Grosse séance le lendemain."]
    # La sortie longue passe mardi, le seuil vendredi à la veille de la VMA.
    assert options[day(4).isoformat()]["warnings"] == ["Grosse séance le lendemain."]


def test_plan_seance_manquee_replacable_sans_inversion(env):
    env.today = day(2)
    missed = env.add(0)
    env.add(3, "aerobic_easy", "Footing", 45)

    assert summary(plan_options(env, missed)) == [
        ("move", day(offset).isoformat()) for offset in (2, 4, 5, 6)
    ]


def test_plan_semaine_suivante_reste_dans_sa_semaine(env):
    later = env.add(9)

    dates = [item["date"] for item in plan_options(env, later)]

    # Le 25 décembre (jour 11) n'est jamais proposé.
    assert dates == [day(offset).isoformat() for offset in (7, 8, 10, 12, 13)]


def test_plan_veille_de_course_et_aujourdhui_indisponible_ecartes(env):
    hard = env.add(1)
    env.db.add(
        Race(id=uuid4(), athlete_profile_id=env.profile.id, name="Trail", date=day(5),
             location="Ici", race_type="trail", distance_km=20, priority="A", status="planned")
    )
    env.db.commit()
    env.checkin(unavailable=True)

    assert [item["date"] for item in plan_options(env, hard)] == [
        day(offset).isoformat() for offset in (2, 3, 6)
    ]


def test_plan_deux_sorties_longues_rapprochees_signalees(env):
    env.add(0, "long_endurance", "Sortie longue", 140, status="completed")
    long_run = env.add(6, "long_endurance", "Sortie longue", 120)

    options = {item["date"]: item for item in plan_options(env, long_run)}

    assert "Autre sortie longue à 2 jours d'écart." in options[day(2).isoformat()]["warnings"]
    assert not any("sortie longue" in text for text in options[day(5).isoformat()]["warnings"])


def test_plan_jamais_noel_ni_le_nouvel_an(env):
    # Semaine du 21 décembre : le 25 n'est jamais proposé.
    env.today = day(7)
    footing = env.add(8, "aerobic_easy", "Footing", 45)
    dates = [item["date"] for item in plan_options(env, footing)]
    assert dates
    assert date(2026, 12, 25).isoformat() not in dates


def test_plan_apres_50_ans_jour_trop_proche_signale_mais_propose(env):
    seuil = env.add(1, title="Seuil")
    env.add(4, "vo2max", "VMA")

    jeune = {item["date"]: item for item in plan_options(env, seuil) if item["kind"] == "move"}
    env.athlete.identity.birth_date = "1970-05-01"
    senior = {item["date"]: item for item in plan_options(env, seuil) if item["kind"] == "move"}

    mercredi = day(2).isoformat()
    # Toujours proposé : l'athlète garde le choix, la note le guide.
    assert mercredi in senior
    assert any("72 h" in text for text in senior[mercredi]["warnings"])
    assert senior[mercredi]["score"] < jeune[mercredi]["score"]
    assert not any("72 h" in text for text in jeune[mercredi]["warnings"])
    # Lundi, à quatre jours de la VMA : rien à signaler.
    assert not any("72 h" in text for text in senior[day(0).isoformat()]["warnings"])
