"""Cartes : domicile (Profil perso) et carte de chaleur « Mes passages »."""

from datetime import datetime
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityStream, AthleteProfile, User
from opencoach.planning.personal_heatmap import decode_polyline, encode_polyline, heatmap_lines, simplify, split_at_gaps


def test_polyline_aller_retour_et_reference():
    assert encode_polyline([(38.5, -120.2), (40.7, -120.95), (43.252, -126.453)]) == "_p~iF~ps|U_ulLnnqC_mqNvxq`@"
    points = [(45.12345, 6.54321), (45.12401, 6.54402)]
    assert decode_polyline(encode_polyline(points)) == points


def test_ligne_droite_reduite_et_trous_coupes():
    straight = [(45.0 + i * 0.0001, 6.0) for i in range(50)]
    assert simplify(straight) == [straight[0], straight[-1]]
    corner = straight + [(45.0049, 6.0 + i * 0.0001) for i in range(1, 30)]
    assert len(simplify(corner)) == 3
    # Saut de plus de 250 m : deux tracés ; positions nulles ignorées.
    pieces = split_at_gaps([(45.0, 6.0), (45.0001, 6.0), (0, 0), (45.01, 6.0), (45.0101, 6.0)])
    assert len(pieces) == 2
    assert heatmap_lines([45.0, 45.0001, None], [6.0, 6.0, None])


def _client():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    session.add(profile)
    session.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    return TestClient(app), session, profile


def test_domicile_facultatif():
    client, _, _ = _client()
    assert client.get("/api/maps/home").json() is None
    home = {"address": "1  Rue de l’Exemple, 00000 Ville", "latitude": 45.1, "longitude": 6.2}
    saved = client.put("/api/maps/home", json=home).json()
    assert saved["address"] == "1 Rue de l’Exemple, 00000 Ville"
    assert client.get("/api/maps/home").json()["latitude"] == 45.1
    assert client.put("/api/maps/home", json={**home, "latitude": 120}).status_code == 422
    assert client.delete("/api/maps/home").status_code == 204
    assert client.get("/api/maps/home").json() is None


def test_carte_de_chaleur_sorties_a_pied_sans_doublon():
    client, session, profile = _client()

    def add(provider: str, sport: str, minute: int, lat0: float, day: int = 2):
        activity = Activity(
            athlete_profile_id=profile.id, provider=provider, provider_activity_id=str(uuid4()), name="Sortie",
            sport_type=sport, start_at=datetime(2026, 11, day, 8, minute), distance_m=1000, moving_time_seconds=400,
        )
        session.add(activity)
        session.flush()
        lats = [lat0 + i * 0.0005 for i in range(20)]
        session.add(ActivityStream(activity_id=activity.id, stream_type="latitude", data=lats))
        session.add(ActivityStream(activity_id=activity.id, stream_type="longitude", data=[6.0] * 20))

    add("coros", "Trail", 0, 45.0)
    add("intervals", "Trail", 1, 45.0)  # même sortie reçue deux fois
    add("coros", "Vélo de route", 0, 46.0, day=3)  # pas à pied
    add("fit", "Course à pied", 0, 47.0, day=4)
    session.commit()
    first = client.get("/api/maps/heatmap").json()
    assert first["activities"] == 2
    assert len(first["lines"]) == 2
    assert {round(decode_polyline(line)[0][0]) for line in first["lines"]} == {45, 47}
    # Gardée en mémoire tant que les traces ne changent pas.
    assert client.get("/api/maps/heatmap").json() == first
