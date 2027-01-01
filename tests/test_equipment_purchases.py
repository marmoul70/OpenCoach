"""Achat de matériel : code-barres qui remplit la fiche, factures chiffrées."""

from uuid import uuid4

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, PurchaseProof, Shoe, User
from opencoach.equipment.barcode_product import guess_product
from opencoach.integrations import product_barcode
from opencoach.integrations.product_barcode import ProductLookupUnavailable, clear_product_cache, find_product

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64
PDF = b"%PDF-1.4 facture"
SHOE = {"items": [{
    "title": "HOKA Speedgoat 6 Men's Trail Running Shoes Galactic Grey Size 8.5 Width D - Medium",
    "brand": "HOKA", "size": "8.5 Medium (D)", "category": "",
}]}


@pytest.fixture(autouse=True)
def _isolated(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    clear_product_cache()
    yield
    clear_product_cache()


@pytest.mark.parametrize(("fiche", "attendu"), [
    (SHOE["items"][0], ("shoe", "Speedgoat 6", "trail", "US 8,5")),
    ({"title": "Salomon Women's Speedcross 4 Trail Running Shoes, Blue, 7.5", "brand": "Salomon"}, ("shoe", "Speedcross 4", "trail", None)),
    ({"title": "Clifton 9 gtx", "brand": "Hoka", "category": "Sport shoes"}, ("shoe", "Clifton 9 gtx", "road", None)),
    ({"title": "Chaussures de running Asics Gel Cumulus EU 42,5", "brand": "Asics"}, ("shoe", "Gel Cumulus", "road", "42,5")),
    ({"title": "NAO+", "brand": "Petzl", "category": "Headlamps"}, ("gear", "NAO+", "headlamp", None)),
    ({"title": "Garmin Forerunner 265 Running Smartwatch", "brand": "Garmin"}, ("watch", "Forerunner 265", None, None)),
    ({"title": "Silicone Watch Band for Forerunner", "brand": ""}, (None, "Silicone Watch Band for Forerunner", None, None)),
    ({"title": "Trail T-Shirt", "brand": "Marque", "size": "m"}, ("gear", "Trail T-Shirt", "tshirt", "M")),
])
def test_fiche_publique_lue(fiche, attendu):
    guess = guess_product(**fiche)
    assert (guess.type, guess.name, guess.category, guess.size) == attendu


def test_sans_titre_rien_n_est_devine():
    assert guess_product(title="  ") is None


def _http(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_deuxieme_base_si_la_premiere_ne_connait_pas():
    seen = []

    def handler(request):
        seen.append(request)
        if "upcitemdb" in request.url.host:
            return httpx.Response(200, json={"items": []})
        return httpx.Response(200, json={"product": {"product_name": "NAO+", "brands": "Petzl", "categories_tags": ["en:headlamps"]}})

    assert find_product("3342540105911", client=_http(handler)).category == "headlamp"
    assert len(seen) == 2
    # Réponse gardée : pas de nouvel appel.
    assert find_product("3342540105911", client=_http(handler)).name == "NAO+"
    assert len(seen) == 2


def test_panne_distincte_d_un_code_inconnu():
    def limited(request):
        return httpx.Response(429 if "upcitemdb" in request.url.host else 404)

    with pytest.raises(ProductLookupUnavailable):
        find_product("3342540105911", client=_http(limited))
    # Une panne n'est pas retenue ; un vrai « inconnu » si.
    assert find_product("3342540105911", client=_http(lambda request: httpx.Response(404))) is None


@pytest.fixture
def setup():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = Session(engine)
    user = User(id=uuid4(), email="camille@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    session.add(profile)
    session.flush()
    session.add(Shoe(id="s1", athlete_profile_id=profile.id, brand="Marque", model="Rapide", active=True, distance_km=0))
    session.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    with TestClient(app) as client:
        yield client, session


def test_scan_public_puis_retenu(setup, monkeypatch):
    client, _ = setup
    calls = []

    def fake(code):
        calls.append(code)
        return guess_product(**SHOE["items"][0])

    monkeypatch.setattr("opencoach.api.equipment_purchases.find_product", fake)
    found = client.get("/api/equipment/barcode/197634457673").json()
    assert found["barcode"] == "0197634457673" and found["source"] == "public"
    assert found["item"]["name"] == "Speedgoat 6"
    saved = {"type": "shoe", "brand": "Hoka", "name": "Speedgoat 6", "category": "trail", "size": "42"}
    assert client.put("/api/equipment/barcode/0197634457673", json=saved).status_code == 204
    assert client.put("/api/equipment/barcode/0197634457673", json=saved | {"size": "42,5"}).status_code == 204
    again = client.get("/api/equipment/barcode/197634457673").json()
    assert again["source"] == "mine" and again["item"] == saved | {"size": "42,5"}
    assert len(calls) == 1
    assert client.get("/api/equipment/barcode/12").status_code == 422


def test_scan_inconnu_ou_bases_muettes(setup, monkeypatch):
    client, _ = setup
    monkeypatch.setattr("opencoach.api.equipment_purchases.find_product", lambda code: None)
    assert client.get("/api/equipment/barcode/3342540105911").json()["source"] == "unknown"

    def down(code):
        raise product_barcode.ProductLookupUnavailable

    monkeypatch.setattr("opencoach.api.equipment_purchases.find_product", down)
    assert client.get("/api/equipment/barcode/3342540105911").json()["source"] == "unavailable"


def test_facture_chiffree_relue_et_gardee_sans_l_objet(setup):
    client, session = setup
    client.post("/api/budget/entries", json={"kind": "shoe", "ref_id": "s1", "amount_eur": 120, "purchased_on": "2026-11-03"})
    url = "/api/equipment/proofs?kind=shoe&ref_id=s1&file_name=ticket.pdf"
    created = client.post(url, content=PDF)
    assert created.status_code == 201, created.text
    proof = created.json()
    # Sans date donnée : celle de la dépense notée dans Budget.
    assert proof["purchased_on"] == "2026-11-03" and proof["label"] == "Marque Rapide"
    assert PDF not in session.scalar(select(PurchaseProof.data_encrypted))
    client.post("/api/equipment/proofs?kind=shoe&ref_id=s1&purchased_on=2026-12-01&file_name=photo.png", content=PNG)
    assert [item["file_name"] for item in client.get("/api/equipment/proofs").json()] == ["photo.png", "ticket.pdf"]
    file = client.get(f"/api/equipment/proofs/{proof['id']}/file?download=true")
    assert file.content == PDF and file.headers["content-type"] == "application/pdf"
    assert file.headers["content-disposition"].startswith("attachment")

    hits = client.get("/api/search?q=facture rapide").json()
    assert "Facture : Marque Rapide" in str(hits)

    session.delete(session.get(Shoe, "s1"))
    session.commit()
    kept = client.get("/api/equipment/proofs?kind=shoe&ref_id=s1").json()
    assert len(kept) == 2 and kept[0]["deleted"] and kept[0]["label"] == "Marque Rapide"
    assert client.delete(f"/api/equipment/proofs/{proof['id']}").status_code == 204
    assert client.get(f"/api/equipment/proofs/{proof['id']}/file").status_code == 404


def test_facture_refusee(setup):
    client, _ = setup
    assert client.post("/api/equipment/proofs?kind=shoe&ref_id=s1", content=b"MZ pas une facture").status_code == 415
    assert client.post("/api/equipment/proofs?kind=shoe&ref_id=autre", content=PDF).status_code == 404
    assert client.post("/api/equipment/proofs?kind=race&ref_id=s1", content=PDF).status_code == 422
    assert client.post("/api/equipment/proofs?kind=shoe&ref_id=s1", content=b"%PDF-" + b"0" * (8 * 1024 * 1024)).status_code == 413
