"""Isolement des données entre athlètes, vérifié sur toute l'API.

Deux comptes : A (connecté) et B. Chaque table liée à un athlète reçoit une ligne
de B, dont tous les textes portent le repère ``SECRETB``. Puis A appelle **toutes**
les routes de l'API, celles qui prennent un identifiant avec ceux de B :

- aucune réponse acceptée ne contient le repère de B ;
- aucune route ne répond « OK » avec l'identifiant d'un objet de B ;
- les données de B sont identiques à la fin (rien modifié ni supprimé).

Une nouvelle table liée à un athlète est remplie d'office. Un nouveau paramètre
d'adresse doit être rangé dans ``PARAM_TABLES`` ou ``PARAM_SKIPPED`` : le test
échoue sinon, pour qu'on décide comment le vérifier.
"""

from __future__ import annotations

import itertools
import re
import socket
import sys
import uuid
from datetime import date, datetime, time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import opencoach.database.models  # noqa: F401
from opencoach.api.app import create_app
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.session import get_db

MARK = "SECRETB"
# Compte connecté dans les tests (voir ``authenticate_api_tests`` de conftest.py).
A_USER = uuid.UUID("00000000-0000-0000-0000-000000000001")

PARAM_TABLES = {
    "session_id": ["training_sessions"],
    "activity_id": ["activities"],
    "other_id": ["activities"],
    "race_id": ["races"],
    "constraint_id": ["athlete_constraints"],
    "absence_id": ["athlete_constraints"],
    "route_id": ["planned_routes"],
    "product_id": ["nutrition_products"],
    "notification_id": ["notifications"],
    "gear_id": ["athlete_gear"],
    "proof_id": ["purchase_proofs"],
    "watch_id": ["athlete_watches"],
    "device_id": ["push_subscriptions"],
    "entry_id": ["budget_entries"],
    "memory_id": ["coach_ai_memories"],
    "conversation_id": ["coach_ai_conversations"],
    "message_id": ["coach_ai_messages"],
    "reminder_id": ["reminders"],
    "saved_id": ["saved_strength_sessions"],
    "checkin_id": ["daily_checkins"],
    "proposal_id": ["daily_adaptation_proposals"],
    # Routes d'administration : A n'est pas admin, elles doivent refuser
    # (objets de l'instance, sans athlète : un identifiant quelconque suffit).
    "user_id": ["users"],
    "request_id": [],
    "invitation_id": [],
    "problem_id": [],
}
PARAM_SKIPPED = {
    "token": "liens publics (partage, agenda, invitation) : jeton haché, testés à part",
    "week_start": "semaine de l'athlète connecté, pas d'objet d'un autre",
    "kind": "documents et tests de surveillance : toujours ceux du compte connecté",
    "side": "photo d'un document du compte connecté",
    "filename": "sauvegardes : réservées à l'admin, testées à part",
    "job_id": "calculs en mémoire, rangés par athlète (testés à part)",
    "provider": "couple fournisseur / identifiant : voir test_provider_activity_isolation",
    "provider_activity_id": "idem",
    "code": "code-barres ou code de proposition CoachIA, pas un objet d'athlète",
    "protocol": "catalogue commun des tests physiologiques",
}
# Suppressions idempotentes : filtrées par compte, elles répondent « supprimé »
# même sans rien trouver. La comparaison avant / après prouve qu'elles ne
# touchent pas aux données de B.
IDEMPOTENT = {("DELETE", "/api/push/devices/{device_id}")}
# Tables sans athlète propre ou impossibles à remplir telles quelles.
TABLE_SKIPPED = {
    "activity_equipment_assignments": "contrainte « un seul équipement » : couverte par activities",
}


def _value(column, table, filled, b_user, b_profile):
    if column.name == "athlete_profile_id":
        return b_profile
    if column.name == "user_id":
        return b_user
    for foreign_key in column.foreign_keys:
        target = foreign_key.column.table.name
        if target in filled:
            return filled[target]
        return None if column.nullable else uuid.uuid4()
    try:
        python_type = column.type.python_type
    except NotImplementedError:
        python_type = str
    if python_type is uuid.UUID:
        return uuid.uuid4()
    if python_type is bool:
        return False
    if python_type is int:
        return 1
    if python_type is float:
        return 1.0
    if python_type is datetime:
        return datetime(2026, 12, 20, 10)
    if python_type is date:
        return date(2026, 12, 20)
    if python_type is time:
        return time(8, 0)
    if python_type is bytes:
        return b"x"
    if python_type in (dict, list):
        return {"note": MARK}
    if column.primary_key:
        return str(uuid.uuid4())
    return f"{MARK}-{table.name}-{column.name}"[: getattr(column.type, "length", None) or 200]


@pytest.fixture
def world(monkeypatch):
    def _no_network(*args, **kwargs):
        raise OSError("réseau coupé pendant le test d'isolement")

    monkeypatch.setattr(socket.socket, "connect", _no_network)
    monkeypatch.setattr(socket, "create_connection", _no_network)

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine)
    for name, module in list(sys.modules.items()):
        if name.startswith("opencoach") and module is not None and hasattr(module, "SessionLocal"):
            monkeypatch.setattr(module, "SessionLocal", session_factory)

    b_user, a_profile, b_profile = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    with session_factory() as session:
        session.add_all([
            User(id=A_USER, email="alex@example.test", username="alex", is_admin=False),
            User(id=b_user, email="camille@example.test", username="camille", is_admin=False),
        ])
        session.flush()
        session.add_all([
            AthleteProfile(id=a_profile, user_id=A_USER, first_name="Alex"),
            AthleteProfile(id=b_profile, user_id=b_user, first_name=MARK),
        ])
        session.commit()

    filled = {"users": b_user, "athlete_profiles": b_profile}
    rows: dict[str, object] = {}
    failures = {}
    with engine.begin() as connection:
        connection.execute(text("pragma foreign_keys = off"))
        for table in Base.metadata.sorted_tables:
            if table.name in filled or table.name in TABLE_SKIPPED:
                continue
            columns = {column.name for column in table.columns}
            targets = {fk.column.table.name for column in table.columns for fk in column.foreign_keys}
            if not ({"athlete_profile_id", "user_id"} & columns or targets & set(filled)):
                continue
            row = {
                column.name: _value(column, table, filled, b_user, b_profile)
                for column in table.columns
                if not (column.primary_key and column.autoincrement is True and _is_integer(column))
            }
            try:
                result = connection.execute(table.insert(), row)
            except Exception as error:  # noqa: BLE001 - signalé par le test
                failures[table.name] = str(error).splitlines()[0]
                continue
            key = list(table.primary_key.columns)[0].name
            filled[table.name] = rows[table.name] = row.get(key) or result.inserted_primary_key[0]
    rows["users"], rows["athlete_profiles"] = b_user, b_profile

    app = create_app()

    def database():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = database
    client = TestClient(app, raise_server_exceptions=False)
    return {"engine": engine, "client": client, "app": app, "rows": rows, "failures": failures}


def _is_integer(column) -> bool:
    try:
        return column.type.python_type is int
    except NotImplementedError:
        return False


def _snapshot(engine, rows):
    """Lignes de B seulement : celles qui portent un identifiant de B."""

    marks = {str(value) for value in rows.values()}
    with engine.connect() as connection:
        return {
            name: sorted(
                values for values in (
                    tuple(map(str, row)) for row in connection.execute(Base.metadata.tables[name].select())
                )
                if marks & set(values)
            )
            for name in rows
        }


def _routes(app):
    for path, operations in app.openapi()["paths"].items():
        for method in operations:
            yield method.upper(), path, re.findall(r"{(\w+)}", path)


def test_chaque_table_d_athlete_est_remplie(world):
    assert world["failures"] == {}, "Tables impossibles à remplir : ranger dans TABLE_SKIPPED avec la raison"
    assert len(world["rows"]) >= 45


def test_chaque_parametre_d_adresse_est_range(world):
    unknown = {
        name for _, _, names in _routes(world["app"]) for name in names
        if name not in PARAM_TABLES and name not in PARAM_SKIPPED
    }
    assert unknown == set(), f"Paramètres à ranger dans PARAM_TABLES ou PARAM_SKIPPED : {sorted(unknown)}"


def test_aucune_route_ne_donne_ni_ne_touche_les_donnees_d_un_autre(world):
    client, rows = world["client"], world["rows"]
    before = _snapshot(world["engine"], rows)
    leaks, accepted, crashes = [], [], []
    tried = 0
    for method, path, names in _routes(world["app"]):
        if any(name in PARAM_SKIPPED for name in names):
            continue
        if names:
            choices = []
            for name in names:
                if not PARAM_TABLES[name]:
                    choices.append([str(uuid.uuid4())])
                    continue
                tables = [table for table in PARAM_TABLES[name] if table in rows]
                assert tables, f"Aucune ligne de B pour {name} ({PARAM_TABLES[name]})"
                choices.append([str(rows[table]) for table in tables])
            urls = []
            for combo in itertools.product(*choices):
                url = path
                for name, value in zip(names, combo):
                    url = url.replace("{%s}" % name, value, 1)
                urls.append(url)
        else:
            urls = [path]
        for url in urls:
            response = client.request(method, url, json={})
            tried += 1
            if response.status_code < 400 and MARK in response.text:
                leaks.append(f"{method} {path} → {response.status_code}")
            if names and response.status_code < 300 and (method, path) not in IDEMPOTENT:
                accepted.append(f"{method} {path} → {response.status_code}")
            if names and response.status_code >= 500:
                crashes.append(f"{method} {path} → {response.status_code}")
    assert tried > 250
    assert leaks == [], "Données de B visibles par A"
    assert accepted == [], "Objet de B accepté par A"
    assert crashes == [], "Erreur serveur sur un objet de B : la route le lit sans vérifier l'athlète"
    after = _snapshot(world["engine"], rows)
    assert all(before[name] for name in rows), "Instantané vide : les lignes de B ne sont pas reconnues"
    changed = [name for name in rows if before[name] != after[name]]
    assert changed == [], f"Données de B modifiées par A : {changed}"


def test_provider_activity_isolation(world):
    from opencoach.database.models import Activity

    client = world["client"]
    with world["engine"].connect() as connection:
        provider, provider_id = connection.execute(
            Activity.__table__.select().with_only_columns(
                Activity.__table__.c.provider, Activity.__table__.c.provider_activity_id,
            )
        ).one()
    response = client.get(f"/api/activities/provider/{provider}/{provider_id}/detail")
    assert response.status_code in (403, 404)
    assert MARK not in response.text

