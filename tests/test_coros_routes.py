"""Envoi d'un parcours GPX dans l'application COROS."""

from uuid import uuid4

import pytest

from opencoach.integrations.coros.errors import CorosMcpToolError
from opencoach.services import coros_activity_details
from opencoach.services.coros_routes import CorosRouteError, gpx_file_name, send_route_to_coros

GPX = '<?xml version="1.0"?><gpx><trk><trkseg><trkpt lat="45.0" lon="5.0"/><trkpt lat="45.1" lon="5.1"/></trkseg></trk></gpx>'


class Client:
    def __init__(self, error=None):
        self.calls = []
        self.error = error

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        if self.error:
            raise self.error
        return {"content": [{"type": "text", "text": "accepted"}]}


@pytest.fixture
def connected(monkeypatch):
    monkeypatch.setattr(coros_activity_details, "coros_access_token", lambda db, athlete: "jeton")


def test_le_parcours_part_a_pied_avec_son_nom(connected):
    client = Client()
    send_route_to_coros(None, uuid4(), name="Boucle des crêtes", gpx=GPX, client_factory=lambda token: client)
    assert client.calls == [("uploadRouteFile", {
        "fileName": "boucle-des-cretes.gpx", "fileContent": GPX, "routeName": "Boucle des crêtes", "routeType": 2,
    })]


def test_un_parcours_deja_dans_coros_est_explique(connected):
    client = Client(CorosMcpToolError("L'outil COROS 'uploadRouteFile' a refusé la requête : route already exists"))
    with pytest.raises(CorosRouteError, match="déjà dans COROS"):
        send_route_to_coros(None, uuid4(), name="Boucle", gpx=GPX, client_factory=lambda token: client)


def test_sans_coros_connecte(monkeypatch):
    monkeypatch.setattr(coros_activity_details, "coros_access_token", lambda db, athlete: None)
    with pytest.raises(CorosRouteError, match="Réglages → COROS"):
        send_route_to_coros(None, uuid4(), name="Boucle", gpx=GPX, client_factory=lambda token: Client())


def test_nom_de_fichier():
    assert gpx_file_name("Trail d'hiver — 21 km") == "trail-d-hiver-21-km.gpx"
    assert gpx_file_name("   ") == "parcours.gpx"
