"""Page « Bibliothèque de séances » : catalogue construit depuis le moteur."""

from fastapi.testclient import TestClient

from opencoach.planning.sessions.library import build_session_library


def test_catalogue_covers_every_family_with_examples():
    families = {family.key: family for family in build_session_library()}
    assert {"easy", "sv1", "sv2", "vo2max", "uphill", "downhill", "long", "strength_legs", "strength_body"} <= set(families)
    assert any(session.name == "Week-end choc" for session in families["long"].sessions)
    for key in ("sv1", "sv2", "vo2max", "uphill", "downhill"):
        assert all(session.example.startswith(("Exemple en", "Circuit")) for session in families[key].sessions), key
    names = [session.name for session in families["strength_body"].sessions]
    assert any(name.startswith("Haut du corps") for name in names)
    assert any(name.startswith("Corps entier") for name in names)


def test_library_api():
    from opencoach.api.app import create_app

    response = TestClient(create_app()).get("/api/coach/library")
    assert response.status_code == 200
    assert len(response.json()["families"]) >= 9
