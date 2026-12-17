"""Stock de nutrition : achats comptés, code-barres, prises en séance, doublons."""

from datetime import date, datetime
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api import nutrition_products
from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import (
    Activity,
    AthleteProfile,
    BudgetEntry,
    NutritionConsumption,
    TrainingSession,
    User,
)
from opencoach.database.session import get_db
from opencoach.integrations.open_food_facts import parse_product

CODE = "3601234567894"


@pytest.fixture
def context(monkeypatch):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    monkeypatch.setattr(nutrition_products, "fetch_product", lambda code: None)
    with factory() as db:
        users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
        profiles = [AthleteProfile(id=uuid4(), user_id=user.id, carbohydrates_per_hour=60) for user in users]
        db.add_all(users)
        db.flush()
        db.add_all(profiles)
        db.commit()
        current = {"id": profiles[0].id}

        def override_db():
            with factory() as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
        yield TestClient(app), db, profiles, current
        app.dependency_overrides.clear()
    engine.dispose()


def add_product(client, **fields) -> dict:
    payload = {"kind": "compote", "name": "Pomme", "brand": "Marque", "carbohydrates_g": 20, **fields}
    response = client.post("/api/nutrition/products", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def buy(client, product: dict, servings: float | None = 10, **fields) -> str:
    response = client.post("/api/budget/entries", json={
        "kind": "nutrition", "ref_id": product["id"], "amount_eur": 10, "purchased_on": "2026-12-01",
        "servings": servings, **fields,
    })
    assert response.status_code == 201, response.text
    return response.json()["id"]


def product(client, product_id: str) -> dict:
    return next(item for item in client.get("/api/nutrition/products").json() if item["id"] == product_id)


def lots(db) -> dict[str, BudgetEntry]:
    db.expire_all()
    return {str(entry.id): entry for entry in db.scalars(select(BudgetEntry))}


def add_session(db, profile, *, minutes=120, linked=True) -> tuple[TrainingSession, Activity | None]:
    activity = None
    if linked:
        activity = Activity(
            id=uuid4(), athlete_profile_id=profile.id, provider="test", provider_activity_id=str(uuid4()),
            name="Sortie", sport_type="Run", start_at=datetime(2026, 12, 14, 8), moving_time_seconds=minutes * 60,
        )
        db.add(activity)
        db.flush()
    session = TrainingSession(
        id=uuid4(), athlete_profile_id=profile.id, date=date(2026, 12, 14), type="long_run", sport_type="Run",
        title="Sortie longue", description="", duration_minutes=minutes, intensity="easy", status="completed",
        activity_id=activity.id if activity else None,
    )
    db.add(session)
    db.commit()
    return session, activity


def take(client, session, *items: tuple[dict, float]):
    return client.put(f"/api/nutrition/consumption?session_id={session.id}", json={
        "items": [{"product_id": item["id"], "servings": servings} for item, servings in items],
    })


def test_buying_again_adds_to_the_same_product(context):
    client, _, _, _ = context
    item = add_product(client, pack_servings=10)
    assert item["stock"] is None
    buy(client, item)
    client.put(f"/api/nutrition/products/{item['id']}", json={**item, "active": False})
    buy(client, item, servings=20, amount_eur=19)
    after = product(client, item["id"])
    assert (after["stock"], after["active"], after["pack_servings"]) == (30, True, 10)
    budget = client.get("/api/budget").json()
    assert budget["total_eur"] == 29
    assert budget["items"][0]["pack_servings"] == 10


def test_powder_doses_come_from_weights(context):
    client, _, _, _ = context
    item = add_product(client, kind="drink", pack_weight_g=3000, serving_weight_g=90)
    assert item["servings_per_pack"] == 33.3


def test_consumption_empties_the_first_to_expire_and_is_reversible(context):
    client, db, profiles, _ = context
    item = add_product(client)
    late = buy(client, item, expires_on="2027-09-01")
    soon = buy(client, item, servings=2, expires_on="2027-01-01")
    session, activity = add_session(db, profiles[0])

    result = take(client, session, (item, 3)).json()
    assert result["carbohydrates_g"] == 60
    assert result["carbohydrates_per_hour"] == 30
    assert result["target_per_hour"] == 60
    assert (lots(db)[soon].servings_left, lots(db)[soon].finished) == (0, True)
    assert lots(db)[late].servings_left == 9
    # Même prise, vue depuis la sortie associée.
    seen = client.get(f"/api/nutrition/consumption?activity_id={activity.id}").json()
    assert seen["items"][0]["servings"] == 3

    # Enregistrer deux fois ne retire rien de plus.
    take(client, session, (item, 3))
    assert product(client, item["id"])["stock"] == 9
    take(client, session, (item, 1))
    assert product(client, item["id"])["stock"] == 11
    assert take(client, session).json()["items"] == []
    assert product(client, item["id"])["stock"] == 12
    assert lots(db)[soon].finished is False
    assert client.get("/api/budget").json()["total_eur"] == 20


def test_consumption_without_stock_is_still_noted(context):
    client, db, profiles, _ = context
    uncounted = add_product(client)
    short = add_product(client, name="Gel", kind="gel")
    buy(client, short, servings=1)
    session, _ = add_session(db, profiles[0], linked=False)
    result = take(client, session, (uncounted, 2), (short, 3)).json()
    assert {item["servings"] for item in result["items"]} == {2, 3}
    assert product(client, uncounted["id"])["stock"] is None
    assert product(client, short["id"])["stock"] == 0
    # Seule la portion réellement retirée revient.
    take(client, session)
    assert product(client, short["id"])["stock"] == 1


def test_deleted_product_keeps_its_consumption(context):
    client, db, profiles, _ = context
    item = add_product(client)
    session, _ = add_session(db, profiles[0])
    take(client, session, (item, 2))
    client.delete(f"/api/nutrition/products/{item['id']}")
    assert take(client, session, (item, 2)).json()["items"][0]["label"] == "Marque Pomme"
    assert take(client, session, (item, 4)).status_code == 404
    assert client.get(f"/api/nutrition/consumption?session_id={session.id}").json()["items"][0]["servings"] == 2


def test_stock_correction_never_changes_the_budget(context):
    client, db, _, _ = context
    item = add_product(client, pack_servings=10)

    def correct(servings):
        return client.post(f"/api/nutrition/products/{item['id']}/stock", json={"servings": servings}).json()["stock"]

    # Achat noté avant le comptage : c'est lui qui est complété.
    old = buy(client, item, servings=None)
    assert correct(4) == 4
    assert (lots(db)[old].servings, len(lots(db))) == (10, 1)
    assert correct(7) == 7
    assert correct(0) == 0
    assert lots(db)[old].finished is True
    assert correct(2) == 2
    assert client.get("/api/budget").json()["total_eur"] == 10

    never_bought = add_product(client, name="Poire")
    response = client.post(f"/api/nutrition/products/{never_bought['id']}/stock", json={"servings": 3})
    assert response.json()["stock"] == 3
    assert client.get("/api/budget").json()["total_eur"] == 10


def test_finishing_and_editing_a_lot(context):
    client, db, profiles, _ = context
    item = add_product(client)
    lot = buy(client, item)
    session, _ = add_session(db, profiles[0])
    take(client, session, (item, 4))
    base = {"amount_eur": 10, "purchased_on": "2026-12-01"}

    # Sans « servings » (ancienne version de l'application) : rien ne bouge.
    client.put(f"/api/budget/entries/{lot}", json=base)
    assert product(client, item["id"])["stock"] == 6
    client.put(f"/api/budget/entries/{lot}", json={**base, "servings": 20})
    assert product(client, item["id"])["stock"] == 16
    client.put(f"/api/budget/entries/{lot}", json={**base, "servings": 20, "finished": True})
    assert product(client, item["id"])["stock"] == 0
    client.put(f"/api/budget/entries/{lot}", json={**base, "servings": 20, "finished": False})
    assert product(client, item["id"])["stock"] == 16


def test_merge_duplicates_keeps_every_purchase(context):
    client, db, profiles, current = context
    old = add_product(client, name="Énergie", barcode=CODE, pack_servings=10)
    new = add_product(client, name="energie")
    other = add_product(client, name="Autre")
    buy(client, old, servings=3)
    buy(client, new)
    session, _ = add_session(db, profiles[0])
    take(client, session, (old, 1))

    url = f"/api/nutrition/products/{new['id']}/merge"
    assert client.post(url, json={"duplicate_id": other["id"]}).status_code == 422
    assert client.post(url, json={"duplicate_id": new["id"]}).status_code == 422
    merged = client.post(url, json={"duplicate_id": old["id"]}).json()
    assert (merged["stock"], merged["barcode"], merged["pack_servings"]) == (12, CODE, 10)
    assert len(client.get("/api/nutrition/products").json()) == 2
    assert client.get("/api/budget").json()["total_eur"] == 20
    db.expire_all()
    assert db.scalars(select(NutritionConsumption)).one().product_id == UUID(new["id"])


def test_barcode_finds_the_product_or_suggests_one(context, monkeypatch):
    client, _, profiles, current = context
    monkeypatch.setattr(nutrition_products, "fetch_product", lambda code: {"name": f"Fiche {code}"})
    item = add_product(client, barcode=f" {CODE} ")
    found = client.get(f"/api/nutrition/barcode/{CODE}").json()
    assert (found["product"]["id"], found["suggestion"]) == (item["id"], None)
    # Code américain à 12 chiffres : même produit en EAN-13.
    unknown = client.get("/api/nutrition/barcode/012345678905").json()
    assert unknown["product"] is None
    assert unknown["suggestion"]["name"] == "Fiche 0012345678905"
    assert client.get("/api/nutrition/barcode/12").status_code == 422
    conflict = client.post("/api/nutrition/products", json={
        "kind": "gel", "name": "Gel", "carbohydrates_g": 25, "barcode": CODE,
    })
    assert conflict.status_code == 409
    current["id"] = profiles[1].id
    assert client.get(f"/api/nutrition/barcode/{CODE}").json()["product"] is None


def test_other_athletes_data_is_out_of_reach(context):
    client, db, profiles, current = context
    item = add_product(client)
    session, activity = add_session(db, profiles[0])
    current["id"] = profiles[1].id
    assert take(client, session, (item, 1)).status_code == 404
    assert client.get(f"/api/nutrition/consumption?activity_id={activity.id}").status_code == 404
    assert client.get("/api/nutrition/consumption").status_code == 404
    assert client.post(f"/api/nutrition/products/{item['id']}/stock", json={"servings": 1}).status_code == 404
    mine, _ = add_session(db, profiles[1])
    assert take(client, mine, (item, 1)).status_code == 404


def test_servings_only_for_nutrition(context):
    client, _, _, _ = context
    response = client.post("/api/budget/entries", json={"kind": "other", "label": "Licence", "amount_eur": 5, "servings": 2})
    assert response.status_code == 422


def test_open_food_facts_values_are_per_serving():
    parsed = parse_product({"product": {
        "product_name_fr": "Compote énergie", "brands": "Marque, Autre", "serving_quantity": "90",
        "product_quantity": 900, "nutriments": {"carbohydrates_100g": 25, "sodium_100g": 0.05},
    }})
    assert parsed == {
        "name": "Compote énergie", "brand": "Marque", "carbohydrates_g": 22.5, "sodium_mg": 45,
        "serving_weight_g": 90.0, "pack_weight_g": 900.0,
    }
    assert parse_product({"status": 0}) is None
    assert parse_product({"product": {"product_name": "X", "nutriments": []}})["carbohydrates_g"] is None
