"""Partage d'un parcours : lien public, image de la carte, GPX."""

from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.authentication.middleware import PUBLIC_PREFIXES
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, PlannedRoute, User
from opencoach.database.session import get_db
from opencoach.planning.route_share_page import build_share_page, route_summary

PNG = b"\x89PNG\r\n\x1a\n" + b"carte" * 10


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    profiles = []
    for _ in range(2):
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profiles.append(AthleteProfile(id=uuid4(), user_id=user.id))
        db.add(profiles[-1])
    route = PlannedRoute(
        athlete_profile_id=profiles[0].id, name="Boucle <des> crêtes", distance_km=12.44,
        elevation_gain_m=321.6, elevation_loss_m=320.2, anchors=[[45.0, 5.0], [45.01, 5.0]],
        legs=[{"mode": "trail", "points": [[45.0, 5.0, 300.0], [45.01, 5.0, 320.0]]}], waypoints=[], preview=[],
    )
    db.add(route)
    db.commit()
    app = create_app()
    current = {"id": profiles[0].id}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    client = TestClient(app)
    client.use_other_athlete = lambda: current.update(id=profiles[1].id)
    return client, db, route


def test_lien_cree_puis_garde_et_page_publique(setup):
    client, _, route = setup
    assert client.get(f"/api/routes/{route.id}/share").json() == {"path": None}
    path = client.put(f"/api/routes/{route.id}/share", content=PNG).json()["path"]
    assert path.startswith("/api/share/routes/")
    # Nouvelle image : même lien.
    assert client.put(f"/api/routes/{route.id}/share", content=PNG + b"2").json()["path"] == path
    assert client.get(f"/api/routes/{route.id}/share").json() == {"path": path}

    page = client.get(path)
    assert page.status_code == 200
    assert "Boucle &lt;des&gt; crêtes" in page.text and "<des>" not in page.text
    assert "12,4 km · 322 m D+" in page.text
    assert f'<a href="http://testserver{path}/card.png' in page.text  # l'image s'ouvre en grand
    assert 'og:image' in page.text and f"{path}/card.png" in page.text
    assert page.headers["x-robots-tag"] == "noindex"
    assert client.get(f"{path}/card.png").content == PNG + b"2"
    gpx = client.get(f"{path}/gpx")
    assert gpx.headers["content-type"].startswith("application/gpx+xml")
    assert "attachment" in gpx.headers["content-disposition"] and "<trkpt" in gpx.text


def test_lien_retire_et_parcours_prive(setup):
    client, _, route = setup
    path = client.put(f"/api/routes/{route.id}/share", content=PNG).json()["path"]
    client.use_other_athlete()
    assert client.put(f"/api/routes/{route.id}/share", content=PNG).status_code == 404
    assert client.delete(f"/api/routes/{route.id}/share").status_code == 404
    assert client.get(path).status_code == 200


def test_lien_supprime_ne_marche_plus(setup):
    client, _, route = setup
    path = client.put(f"/api/routes/{route.id}/share", content=PNG).json()["path"]
    assert client.delete(f"/api/routes/{route.id}/share").status_code == 204
    assert client.get(path).status_code == 404
    assert client.get(f"{path}/gpx").status_code == 404
    assert client.get("/api/share/routes/inconnu").status_code == 404


def test_image_refusee(setup):
    client, _, route = setup
    assert client.put(f"/api/routes/{route.id}/share", content=b"pas une image").status_code == 422


def test_seul_le_lien_public_echappe_a_la_connexion():
    assert "/api/share/routes/abc".startswith(PUBLIC_PREFIXES)
    assert not "/api/routes/abc/share".startswith(PUBLIC_PREFIXES)
    assert not "/api/routes/abc/gpx".startswith(PUBLIC_PREFIXES)


def test_resume_sans_denivele_nul():
    assert route_summary(12.44, 321.6) == "12,4 km · 322 m D+"
    assert route_summary(5.0, 0.2) == "5,0 km"
    assert route_summary(5.0, None) == "5,0 km"
    page = build_share_page(name="Plat", distance_km=5, gain_m=None, page_url="u", image_url="i", gpx_url="g")
    assert "D+" not in page and "Télécharger le GPX" in page
