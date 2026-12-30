"""Recherche globale : mots, dates, catégories, données d'un seul athlète."""

from datetime import date, datetime, time
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.models.activity import Activity
from opencoach.database.models.race import Race
from opencoach.database.models.reminder import Reminder
from opencoach.database.models.shoe import Shoe
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.session import get_db
from opencoach.search.matching import date_words, score, tokens
from opencoach.services.global_search import global_search

TODAY = date(2027, 3, 10)


def test_mots_et_dates():
    assert score(tokens("Sortie Trail"), "Sortie trail du matin", None, TODAY) > 0
    # Une faute de frappe est tolérée, avec moins de points qu'un mot juste.
    assert 0 < score(tokens("trial"), "Sortie trail", None, TODAY) < score(tokens("trail"), "Sortie trail", None, TODAY)
    assert score(tokens("fractionne"), "Fractionné court", None, TODAY) > 0
    assert score(tokens("zzzz"), "Sortie trail", None, TODAY) == 0
    # La ponctuation coupe les mots, le titre compte plus.
    assert score(tokens("pass"), "PPS (Pass Prévention Santé)", None, TODAY) >= 3
    assert score(tokens("pps"), "x", None, TODAY, title="PPS") > score(tokens("pps"), "Renouvellement du PPS", None, TODAY)
    assert score(tokens("23"), "Sortie", date(2023, 5, 4), TODAY) == 0  # « 23 » n'est pas « 2023 »
    for query in ("09/03", "9 mars", "mars 2027", "mardi", "hier", "2027-03-09"):
        assert score(tokens(query), "Sortie", date(2027, 3, 9), TODAY) > 0, query
    assert "demain" in date_words(date(2027, 3, 11), TODAY)
    assert score(tokens("fevrier"), "Sortie", date(2027, 3, 9), TODAY) == 0
    # Début de mot mieux noté qu'un bout de mot.
    assert score(tokens("col"), "Ravito du col", None, TODAY) > score(tokens("col"), "Chocolat", None, TODAY)


def _database():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
        profiles = [AthleteProfile(id=uuid4(), user_id=user.id) for user in users]
        db.add_all(users)
        db.flush()
        db.add_all(profiles)
        mine, other = profiles[0].id, profiles[1].id
        db.add_all([
            Activity(id=uuid4(), athlete_profile_id=mine, provider="coros", provider_activity_id="1", name="Trail des crêtes",
                     sport_type="Trail Run", start_at=datetime(2027, 3, 9, 8), distance_m=21000),
            # Même sortie chez Intervals : comptée une fois.
            Activity(id=uuid4(), athlete_profile_id=mine, provider="intervals", provider_activity_id="i1", name="Trail des crêtes",
                     sport_type="TrailRun", start_at=datetime(2027, 3, 9, 8, 0, 30), distance_m=21000),
            Activity(id=uuid4(), athlete_profile_id=other, provider="coros", provider_activity_id="2", name="Trail secret",
                     sport_type="Trail Run", start_at=datetime(2027, 3, 9, 8)),
            TrainingSession(id=uuid4(), athlete_profile_id=mine, date=date(2027, 3, 12), type="threshold", sport_type="Run",
                            title="Seuil 5 min", description="", duration_minutes=60, intensity="hard", status="planned"),
            Race(id=uuid4(), athlete_profile_id=mine, date=date(2027, 6, 5), name="Course A", location="Ville B",
                 race_type="trail", priority="primary", distance_km=42, status="planned"),
            Shoe(id="s1", athlete_profile_id=mine, model="Route 1", brand="Marque A", active=True, distance_km=200),
            Reminder(id=uuid4(), athlete_profile_id=mine, title="Inscriptions Course A", remind_on=date(2027, 3, 12), remind_at=time(9)),
        ])
        db.commit()
    return engine, factory, mine, other


def test_categories_et_athlete():
    engine, factory, mine, other = _database()
    with factory() as db:
        found = {category.key: category for category in global_search(db, mine, "trail", today=TODAY)}
        assert found["activities"].total == 1 and found["activities"].items[0].path == "/activities/coros/1"
        assert found["races"].items[0].title == "Course A"
        assert "library" in found
        course = {category.key: category.total for category in global_search(db, mine, "course a", today=TODAY)}
        assert course["races"] == 1 and course["reminders"] == 1
        dated = {category.key for category in global_search(db, mine, "12/03", today=TODAY)}
        assert {"sessions", "reminders"} <= dated
        assert global_search(db, mine, "marque a", today=TODAY)[0].key == "equipment"
        assert global_search(db, mine, "x", today=TODAY) == []
        # « pps » mène d'abord au document, même pas encore rempli.
        pps = global_search(db, mine, "pps", today=TODAY)[0]
        assert pps.key == "documents" and pps.items[0].title.startswith("PPS") and pps.items[0].subtitle == "À ajouter"
        assert global_search(db, mine, "carte identite", today=TODAY)[0].items[0].path == "/profile/documents"
        other_hits = {category.key: category for category in global_search(db, other, "trail", today=TODAY)}
        assert other_hits["activities"].items[0].title == "Trail secret" and "races" not in other_hits
    engine.dispose()


def test_exercices_par_leur_nom_et_leurs_autres_noms():
    engine, factory, mine, _other = _database()
    with factory() as db:
        for query in ("traction", "pull up", "fente bulgare"):
            found = {category.key: category for category in global_search(db, mine, query, today=TODAY)}
            assert "exercises" in found, query
        hit = {c.key: c for c in global_search(db, mine, "pull up", today=TODAY)}["exercises"].items
        assert hit[0].title == "Tractions" or any(item.title == "Tractions" for item in hit)
        assert any(item.path.startswith("/library?view=exercises&exercise=") for item in hit)
    engine.dispose()


def test_route():
    engine, factory, mine, _other = _database()

    def override_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: mine
    try:
        body = TestClient(app).get("/api/search", params={"q": "seuil"}).json()
        sessions = next(category for category in body["categories"] if category["key"] == "sessions")
        assert sessions["label"] == "Séances" and sessions["items"][0]["date"] == "2027-03-12"
    finally:
        app.dependency_overrides.clear()
    engine.dispose()


def test_mots_de_sport_comme_les_pastilles_d_activites():
    from opencoach.services.global_search import sport_words

    # « hybride » contient « ride » : la famille renfo passe avant le vélo.
    assert "vélo" not in sport_words("Entraînement hybride")
    assert "renforcement" in sport_words("Entraînement hybride")
    assert "renforcement" in sport_words("Cardio extérieur")
    assert "vélo" in sport_words("VTT")
    assert "natation" in sport_words("Paddle")
    assert sport_words("TrailRun").startswith("trail")
