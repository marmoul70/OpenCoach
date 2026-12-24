"""Import d'une sortie depuis un fichier FIT (export Strava)."""

from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from coros_fit_builder import build_fit
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityStream, AthleteProfile, Race, User
from opencoach.services.fit_import import import_activity_file

START = datetime(2026, 11, 29, 8, 30, tzinfo=timezone.utc)


def _fit() -> bytes:
    records = [(second, second * 3.0, 140 + second // 60, 3.0, 85, 250) for second in range(0, 1201, 10)]
    laps = [(0, 600, 1800.0, 142, 150, 3.0, 40), (600, 1200, 1800.0, 152, 160, 3.0, 25)]
    return build_fit(start=START, records=records, laps=laps)


def _db():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    profile = AthleteProfile(user=User(email=f"{uuid4()}@example.test", username="athlete", active=True))
    db.add(profile)
    db.commit()
    return db, profile


def test_import_creates_activity_with_detail_and_reuses_duplicates():
    db, profile = _db()

    result = import_activity_file(db, profile.id, _fit(), file_name="Trail du matin.fit")
    activity = result.activity
    assert result.created is True
    assert activity.provider == "fit"
    assert activity.name == "Trail du matin"
    assert activity.start_at == START.replace(tzinfo=None)
    assert activity.start_at_local == datetime(2026, 11, 29, 9, 30)
    assert activity.sport_type == "Trail"  # nom contenant « trail »
    assert activity.distance_m == 3600.0
    assert activity.elapsed_time_seconds == 1200
    assert activity.average_heart_rate is not None
    streams = db.scalars(select(ActivityStream.stream_type).where(ActivityStream.activity_id == activity.id)).all()
    assert {"heartrate", "distance", "time"} <= set(streams)

    again = import_activity_file(db, profile.id, _fit(), file_name="copie.fit")
    assert again.created is False
    assert again.activity.id == activity.id
    assert len(db.scalars(select(Activity)).all()) == 1


def test_api_imports_and_links_race():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _db()
    race = Race(
        athlete_profile_id=profile.id, date=date(2026, 11, 29), name="Trail du matin", location="Montagne",
        race_type="trail", priority="A", distance_km=3.6, status="completed",
    )
    db.add(race)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    bad = client.post("/api/activities/import-fit?file_name=x.fit", content=b"pas un fit")
    assert bad.status_code == 422

    response = client.post(f"/api/activities/import-fit?file_name=crêtes.fit&race_id={race.id}", content=_fit())
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["created"] is True and body["linked_race"] is True
    db.refresh(race)
    assert str(race.activity_id) == body["activity_id"]


def test_api_change_le_sport_et_limite_la_liste_a_la_periode():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _db()
    activity = import_activity_file(db, profile.id, _fit(), file_name="ski.fit").activity
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    assert client.put(f"/api/activities/{activity.id}/sport", json={"sport_type": "Licorne"}).status_code == 422
    response = client.put(f"/api/activities/{activity.id}/sport", json={"sport_type": "Ski de fond"})
    assert response.status_code == 200 and response.json() == {"sport_type": "Ski de fond"}
    db.refresh(activity)
    assert activity.sport_type == "Ski de fond"
    assert client.put(f"/api/activities/{uuid4()}/sport", json={"sport_type": "Trail"}).status_code == 404

    assert len(client.get("/api/activities?since=2026-11-20").json()) == 1
    assert client.get("/api/activities?since=2026-11-30").json() == []
    assert len(client.get("/api/activities").json()) == 1
    assert client.get("/api/activities/previews?since=2026-12-05").json() == {}
    assert str(activity.id) in client.get("/api/activities/previews?since=2026-11-20").json()


def _coros_activity(db, profile, *, start=START, distance_m=3600.0, label="480642937015795717"):
    activity = Activity(
        athlete_profile_id=profile.id, provider="coros", provider_activity_id=label,
        name="Trail", sport_type="Trail", start_at=start.replace(tzinfo=None), distance_m=distance_m,
    )
    db.add(activity)
    db.commit()
    return activity


def _streams(db, activity):
    return set(db.scalars(select(ActivityStream.stream_type).where(ActivityStream.activity_id == activity.id)).all())


def test_fichier_complete_une_sortie_coros_sans_detail():
    """COROS ne fournit plus le fichier des vieilles sorties : celui exporté de la montre les complète."""
    from opencoach.services.fit_import import DetailMismatchError, attach_detail_from_file

    db, profile = _db()
    activity = _coros_activity(db, profile)
    assert attach_detail_from_file(db, profile.id, activity, _fit(), file_name="trail.fit") == "imported"
    assert {"heartrate", "distance", "time"} <= _streams(db, activity)
    assert attach_detail_from_file(db, profile.id, activity, _fit()) == "already"
    assert len(db.scalars(select(Activity)).all()) == 1  # aucune sortie en plus

    other = _coros_activity(db, profile, start=datetime(2026, 11, 30, 8, 30, tzinfo=timezone.utc), label="autre")
    try:
        attach_detail_from_file(db, profile.id, other, _fit())
        raise AssertionError("le fichier d'une autre sortie doit être refusé")
    except DetailMismatchError:
        pass
    assert _streams(db, other) == set()


def test_import_general_complete_la_sortie_existante():
    db, profile = _db()
    activity = _coros_activity(db, profile)
    result = import_activity_file(db, profile.id, _fit(), file_name="trail.fit")
    assert result.created is False and result.activity.id == activity.id
    assert {"heartrate", "distance"} <= _streams(db, activity)
    # Distance trop différente : même heure mais pas la même sortie, rien n'est ajouté.
    db2, profile2 = _db()
    far = _coros_activity(db2, profile2, distance_m=20000.0)
    import_activity_file(db2, profile2.id, _fit())
    assert _streams(db2, far) == set()


def test_api_detail_upload():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _db()
    activity = _coros_activity(db, profile)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)
    url = f"/api/activities/{activity.id}/detail/upload?file_name=trail.fit"
    assert client.post(url, content=b"pas un fit").status_code == 422
    assert client.post(url, content=b"").status_code == 422
    response = client.post(url, content=_fit())
    assert response.status_code == 200 and response.json() == {"status": "imported"}
    assert client.post(f"/api/activities/{uuid4()}/detail/upload", content=_fit()).status_code == 404


def test_coros_sans_fichier_pour_une_vieille_sortie():
    from opencoach.integrations.coros.errors import CorosMcpToolError
    from opencoach.services.coros_activity_details import import_single_activity_detail

    db, profile = _db()
    activity = _coros_activity(db, profile)

    class Client:
        def __init__(self, message):
            self.message = message

        def call_tool(self, *_args, **_kwargs):
            raise CorosMcpToolError(self.message)

    old = Client(f"L'outil COROS a refusé la requête : COROS did not return a FIT file URL for labelId: {activity.provider_activity_id}")
    assert import_single_activity_detail(db, profile.id, activity, old) == "unavailable"
    assert import_single_activity_detail(db, profile.id, activity, Client("Too many requests")) == "quota"


def test_renommer_une_sortie_garde_le_nom_a_la_synchro():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.repositories.sql_activity import SqlActivityRepository
    from opencoach.database.session import get_db
    from opencoach.models import Activity as DomainActivity

    db, profile = _db()
    activity = _coros_activity(db, profile)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    assert client.put(f"/api/activities/{activity.id}/name", json={"name": "   "}).status_code == 422
    assert client.put(f"/api/activities/{activity.id}/name", json={"name": "x" * 121}).status_code == 422
    assert client.put(f"/api/activities/{uuid4()}/name", json={"name": "Boucle"}).status_code == 404
    response = client.put(f"/api/activities/{activity.id}/name", json={"name": "  Boucle   du lac "})
    assert response.status_code == 200 and response.json() == {"name": "Boucle du lac"}

    # La montre renvoie la sortie : le nom choisi reste.
    SqlActivityRepository(db).save_activity(profile.id, DomainActivity(
        provider="coros", provider_activity_id="480642937015795717", name="Trail du matin",
        sport_type="Trail", start_at=START.replace(tzinfo=None), distance_m=3600.0,
    ))
    db.refresh(activity)
    assert activity.name == "Boucle du lac" and activity.name_locked


def test_nom_et_sport_d_une_sortie_suivent_sa_seance_en_plus():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.models import TrainingSession
    from opencoach.database.session import get_db

    db, profile = _db()
    activity = _coros_activity(db, profile)
    extra = TrainingSession(
        id=uuid4(), athlete_profile_id=profile.id, date=START.date(), type="supplementary", title="Yoga",
        sport_type="Yoga", description="", duration_minutes=26, intensity="easy", status="completed", activity_id=activity.id,
    )
    planned = TrainingSession(
        id=uuid4(), athlete_profile_id=profile.id, date=START.date(), type="strength_lower_body", title="Renforcement",
        description="", duration_minutes=20, intensity="easy", status="completed", activity_id=activity.id,
    )
    db.add_all([extra, planned])
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    assert client.put(f"/api/activities/{activity.id}/name", json={"name": "Proprioception et étirement"}).status_code == 200
    db.refresh(extra)
    db.refresh(planned)
    assert extra.title == "Proprioception et étirement"
    # Une séance du programme garde son titre.
    assert planned.title == "Renforcement"
