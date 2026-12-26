"""Budget : dépenses, création au bon endroit, totaux et péremptions."""

from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import (
    AthleteGear,
    AthleteProfile,
    BudgetEntry,
    Notification,
    NutritionProduct,
    Race,
    Shoe,
    User,
)
from opencoach.database.session import get_db
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.nutrition_expiry import expiry_status, send_expiry_reminders

NOON = datetime(2026, 12, 12, 11, 0, tzinfo=timezone.utc)


@pytest.fixture
def context():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
        profiles = [AthleteProfile(id=uuid4(), user_id=user.id) for user in users]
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
        yield TestClient(app), db, users, profiles, current
        app.dependency_overrides.clear()
    engine.dispose()


def find(budget: dict, name: str) -> dict:
    return next(item for item in budget["items"] if item["name"] == name)


def test_new_item_lands_in_the_right_place(context):
    client, db, _, profiles, _ = context
    cases = [
        ("shoe", {"name": "Peregrine 15", "brand": "Saucony", "category": "trail"}, "shoes"),
        ("bike", {"name": "Grail", "category": "gravel"}, "bikes"),
        ("watch", {"name": "Pace 3", "brand": "COROS"}, "watches"),
        ("gear", {"name": "Split", "category": "shorts"}, "clothing"),
        ("gear", {"name": "Distance Z", "category": "poles"}, "accessories"),
        ("gear", {"name": "Haltères 2 × 8 kg", "category": "dumbbell"}, "strength"),
        ("nutrition", {"name": "Gel 100", "category": "gel", "carbohydrates_g": 25}, "nutrition"),
    ]
    for kind, item, _category in cases:
        response = client.post("/api/budget/entries", json={
            "kind": kind, "new_item": item, "amount_eur": 10.5, "purchased_on": "2026-03-01",
        })
        assert response.status_code == 201, response.text

    budget = client.get("/api/budget").json()
    for _, item, category in cases:
        name = " ".join(part for part in (item.get("brand"), item["name"]) if part)
        assert find(budget, name)["category"] == category
        assert find(budget, name)["total_eur"] == 10.5
    assert budget["total_eur"] == 73.5

    shoe = db.scalar(select(Shoe))
    assert (shoe.athlete_profile_id, shoe.category, shoe.distance_km) == (profiles[0].id, "trail", 0)
    assert shoe.mileage_reference_at is not None
    assert db.scalar(select(NutritionProduct)).carbohydrates_g == 25
    assert len(db.scalars(select(AthleteGear)).all()) == 3


@pytest.mark.parametrize("payload", [
    {"kind": "other", "amount_eur": 10},
    {"kind": "shoe", "new_item": {"name": "X", "category": "poles"}, "amount_eur": 10},
    {"kind": "race", "new_item": {"name": "X"}, "amount_eur": 10},
    {"kind": "nutrition", "new_item": {"name": "X", "category": "gel"}, "amount_eur": 1},
    {"kind": "other", "label": "Kiné"},
    {"kind": "other", "label": "Kiné", "amount_eur": -1},
    {"kind": "other", "label": "Kiné", "amount_eur": 1, "expires_on": "2027-01-01"},
])
def test_invalid_entries_create_nothing(context, payload):
    client, db, *_ = context
    assert client.post("/api/budget/entries", json=payload).status_code == 422
    assert db.scalar(select(BudgetEntry)) is None
    assert db.scalar(select(Shoe)) is None


def test_years_use_the_race_date_and_fill_gaps(context):
    client, db, _, profiles, _ = context
    this_year = date.today().year
    race = Race(
        id=uuid4(), athlete_profile_id=profiles[0].id, date=date(this_year - 2, 6, 1),
        name="Trail des crêtes", race_type="trail", distance_km=30,
    )
    db.add(race)
    db.commit()
    for payload in (
        {"kind": "race", "ref_id": str(race.id), "amount_eur": 45},
        {"kind": "other", "label": "Licence", "amount_eur": 60, "purchased_on": f"{this_year}-01-02"},
        {"kind": "other", "label": "Kiné", "amount_eur": 50},
    ):
        assert client.post("/api/budget/entries", json=payload).status_code == 201

    budget = client.get("/api/budget").json()
    assert [(row["year"], row["total_eur"]) for row in budget["years"]] == [
        (this_year - 2, 45), (this_year - 1, 0), (this_year, 60),
    ]
    assert budget["years"][0]["categories"] == {"races": 45}
    assert budget["years"][0]["monthly_eur"] == 3.75
    assert budget["undated_eur"] == 50
    assert budget["total_eur"] == 155


def test_several_purchases_and_cost_per_km(context):
    client, db, _, profiles, _ = context
    db.add(Shoe(id="s1", athlete_profile_id=profiles[0].id, model="Trabuco", distance_km=500))
    db.commit()
    for amount in (120, 10):
        client.post("/api/budget/entries", json={"kind": "shoe", "ref_id": "s1", "amount_eur": amount})
    item = find(client.get("/api/budget").json(), "Trabuco")
    assert (item["total_eur"], item["cost_per_km"], len(item["entries"])) == (130, 0.26, 2)

    # Paire supprimée : la dépense reste dans le budget.
    db.delete(db.get(Shoe, "s1"))
    db.commit()
    item = find(client.get("/api/budget").json(), "Trabuco")
    assert item["deleted"] and item["category"] == "shoes" and item["total_eur"] == 130

    entry_id = item["entries"][0]["id"]
    assert client.put(f"/api/budget/entries/{entry_id}", json={"amount_eur": 20}).status_code == 200
    assert client.delete(f"/api/budget/entries/{item['entries'][1]['id']}").status_code == 204
    assert client.get("/api/budget").json()["total_eur"] == 20


def test_accounts_are_isolated(context):
    client, _, _, profiles, current = context
    entry_id = client.post(
        "/api/budget/entries", json={"kind": "other", "label": "Kiné", "amount_eur": 50},
    ).json()["id"]
    shoe_id = client.post("/api/budget/entries", json={
        "kind": "shoe", "new_item": {"name": "A", "category": "road"}, "amount_eur": 1,
    }).json()["ref_id"]
    current["id"] = profiles[1].id
    assert client.get("/api/budget").json()["items"] == []
    assert client.put(f"/api/budget/entries/{entry_id}", json={"amount_eur": 1}).status_code == 404
    assert client.delete(f"/api/budget/entries/{entry_id}").status_code == 404
    assert client.post(
        "/api/budget/entries", json={"kind": "shoe", "ref_id": shoe_id, "amount_eur": 1},
    ).status_code == 404


def test_expiry_status_limits():
    today = date(2026, 12, 12)
    assert expiry_status(None, today) is None
    assert expiry_status(today + timedelta(days=31), today) is None
    assert expiry_status(today + timedelta(days=30), today) == "soon"
    assert expiry_status(today, today) == "soon"
    assert expiry_status(today - timedelta(days=1), today) == "expired"


def test_expiring_products_are_listed_until_finished(context):
    client, *_ = context
    expires = (date.today() + timedelta(days=5)).isoformat()
    entry_id = client.post("/api/budget/entries", json={
        "kind": "nutrition", "expires_on": expires,
        "new_item": {"name": "Gel", "category": "gel", "carbohydrates_g": 25},
    }).json()["id"]
    [row] = client.get("/api/budget").json()["expiring"]
    assert (row["name"], row["status"], row["days_left"]) == ("Gel", "soon", 5)
    client.put(f"/api/budget/entries/{entry_id}", json={"expires_on": expires, "finished": True})
    assert client.get("/api/budget").json()["expiring"] == []


def lot(db: Session, profile, label: str, expires_on: date, **values) -> BudgetEntry:
    entry = BudgetEntry(
        athlete_profile_id=profile.id, kind="nutrition", ref_id=label, label=label,
        category="nutrition", expires_on=expires_on, **values,
    )
    db.add(entry)
    db.commit()
    return entry


def test_one_grouped_reminder_per_stage(context):
    _, db, users, profiles, _ = context
    lot(db, profiles[0], "Gel", date(2027, 1, 1))
    lot(db, profiles[0], "Barre", date(2026, 12, 1))
    lot(db, profiles[0], "Compote finie", date(2026, 12, 1), finished=True)
    lot(db, profiles[0], "Poudre", date(2027, 6, 1))

    assert send_expiry_reminders(db, now=NOON.replace(hour=3)) == 0
    assert send_expiry_reminders(db, now=NOON) == 1
    assert send_expiry_reminders(db, now=NOON) == 0
    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == users[0].id
    assert notification.url == "/nutrition"
    assert notification.body == (
        "Barre : périmé depuis le 1er décembre 2026. "
        "Gel : à consommer avant le 1er janvier 2027."
    )
    # Une fois la date passée, un dernier rappel pour le gel seulement.
    assert send_expiry_reminders(db, now=NOON + timedelta(days=30)) == 1
    bodies = {item.body for item in db.scalars(select(Notification))}
    assert "Gel : périmé depuis le 1er janvier 2027." in bodies


def test_disabled_reminder_is_sent_once_reenabled(context):
    _, db, users, profiles, _ = context
    lot(db, profiles[0], "Gel", date(2027, 1, 1))
    update_preferences(db, users[0].id, {"nutrition_expiry": False})
    assert send_expiry_reminders(db, now=NOON) == 0
    update_preferences(db, users[0].id, {"nutrition_expiry": True})
    assert send_expiry_reminders(db, now=NOON) == 1
