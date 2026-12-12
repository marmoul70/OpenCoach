"""Journal des problèmes : regroupement, secrets masqués, accès réservé."""

import logging
from datetime import datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api import problem_middleware, problems
from opencoach.api.app import create_app
from opencoach.api.problem_middleware import is_reportable, request_location
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.database.base import Base
from opencoach.database.models import ProblemReport, User
from opencoach.database.session import get_db
from opencoach.services import problem_log
from opencoach.services.problem_log import Problem, redact, run_logged_task, store_problem

NOW = datetime(2026, 12, 12, 20, 0)


@pytest.fixture
def session():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with Session(engine) as value:
        yield value


@pytest.fixture
def recorded(monkeypatch):
    """Problèmes notés, sans base ni fil d'écriture."""

    items: list[Problem] = []
    for module in (problem_log, problem_middleware, problems):
        monkeypatch.setattr(module, "record_problem", items.append)
    return items


def add_user(session, *, is_admin):
    user = User(
        id=uuid4(),
        username="eva" if is_admin else "lou",
        email=f"{uuid4()}@example.test",
        is_admin=is_admin,
    )
    session.add(user)
    session.commit()
    return user


def client_for(session, user, **options):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user_id] = lambda: user.id

    @app.get("/api/essai/{item}/plante")
    def plante(item: str):
        raise ValueError("calcul impossible")

    @app.get("/api/essai/{item}/fournisseur")
    def fournisseur(item: str):
        try:
            raise TimeoutError("COROS muet")
        except TimeoutError as exc:
            raise HTTPException(status_code=502, detail="COROS ne répond pas.") from exc

    @app.get("/api/essai/journal")
    def journal():
        logging.getLogger("opencoach.essai").error("Échec détaillé")
        raise HTTPException(status_code=500, detail="Échec")

    @app.post("/api/essai/{item}/refus")
    def refus(item: str, valeur: int = 0):
        raise HTTPException(status_code=409, detail="Séance déjà envoyée.")

    @app.get("/api/essai/{item}/absent")
    def absent(item: str):
        raise HTTPException(status_code=404, detail="Pas de parcours.")

    return TestClient(app, **options)


def test_repetitions_are_grouped_and_reopened(session):
    store_problem(session, Problem("server", "error", "Échec 12 du profil", "GET /api/x"), now=NOW)
    row = session.scalar(select(ProblemReport))
    row.resolved_at = NOW
    session.commit()
    store_problem(
        session,
        Problem("server", "error", "Échec 47 du profil", "GET /api/x", "trace"),
        now=NOW + timedelta(hours=1),
    )
    store_problem(session, Problem("task", "error", "Échec 12 du profil", "Sauvegarde"), now=NOW)
    rows = session.scalars(select(ProblemReport).order_by(ProblemReport.occurrences.desc())).all()
    assert [item.occurrences for item in rows] == [2, 1]
    assert rows[0].resolved_at is None
    assert rows[0].detail == "trace"
    assert rows[0].first_seen_at == NOW
    assert rows[0].last_seen_at == NOW + timedelta(hours=1)


def test_old_and_excess_entries_are_removed(session, monkeypatch):
    monkeypatch.setattr(problem_log, "MAX_ROWS", 2)
    store_problem(session, Problem("server", "error", "ancien"), now=NOW - timedelta(days=61))
    for index, name in enumerate(("a", "b", "c")):
        store_problem(session, Problem("server", "error", name), now=NOW + timedelta(minutes=index))
    assert set(session.scalars(select(ProblemReport.title))) == {"b", "c"}


@pytest.mark.parametrize(
    ("text", "hidden"),
    [
        ("Authorization: Bearer abcdef.ghijkl", "abcdef"),
        ('{"password": "très secret"}', "secret"),
        ("OPENCOACH_SECRET_KEY=valeur123", "valeur123"),
        ("refresh_token='zz9988'", "zz9988"),
        ("https://api.test/v1?latitude=48.4&key=1", "48.4"),
        ("https://eva:motdepasse@nas.test/x", "motdepasse"),
        ("[SQL: INSERT INTO x]\n[parameters: ('genou gauche', 3)]", "genou"),
        ("x [type=int, input_value='fatigue', input_type=str]", "fatigue"),
        ("contact eva.dupont@example.test", "dupont"),
        ("jeton gAAAAABlY2hhbnRpbGxvbl9kZV9qZXRvbl8xMjM0NTY3ODkw", "gAAAAAB"),
    ],
)
def test_secrets_are_masked(text, hidden):
    assert hidden not in redact(text)


def test_useful_text_is_kept():
    text = 'File "/srv/app/x.py", line 12, in refresh_fitness_status_safely_for_the_athlete'
    assert redact(text) == text
    identifier = "séance 0e96b6c2-39c2-405e-a0ca-82827ad5409b"
    assert redact(identifier) == identifier


def test_normal_refusals_are_ignored():
    assert not is_reportable("GET", 200)
    assert not is_reportable("GET", 401)
    assert not is_reportable("POST", 403)
    assert not is_reportable("GET", 404)
    assert is_reportable("PUT", 404)
    assert is_reportable("POST", 422)
    assert is_reportable("GET", 503)


def test_location_hides_identifiers_and_calendar_token():
    identifier = uuid4()
    assert request_location("GET", f"/api/races/{identifier}/course") == "GET /api/races/{id}/course"
    assert "secret" not in request_location("GET", "/api/calendar/feed/secret.ics")


def test_unexpected_error_keeps_its_trace(session, recorded):
    client = client_for(session, add_user(session, is_admin=True), raise_server_exceptions=False)
    assert client.get(f"/api/essai/{uuid4()}/plante").status_code == 500
    [problem] = recorded
    assert problem.level == "error"
    assert problem.location == "GET /api/essai/{id}/plante"
    assert "ValueError — calcul impossible" in problem.title
    assert "Traceback" in problem.detail


def test_failed_response_keeps_its_cause(session, recorded):
    client = client_for(session, add_user(session, is_admin=True))
    response = client.get("/api/essai/1/fournisseur")
    assert response.status_code == 502
    assert response.json() == {"detail": "COROS ne répond pas."}
    [problem] = recorded
    assert problem.title == "COROS ne répond pas. (502)"
    assert "COROS muet" in problem.detail


def test_failure_already_logged_is_not_noted_twice(session, recorded):
    client = client_for(session, add_user(session, is_admin=True))
    client.get("/api/essai/journal")
    assert [(item.title, item.location) for item in recorded] == [
        ("Échec détaillé", "GET /api/essai/journal")
    ]


def test_refused_action_and_missing_item(session, recorded):
    client = client_for(session, add_user(session, is_admin=True))
    client.get("/api/essai/1/absent")
    assert recorded == []
    client.post("/api/essai/1/refus")
    assert recorded[0].level == "refused"
    assert recorded[0].title == "Séance déjà envoyée. (409)"
    # Une valeur saisie refusée n'est jamais recopiée.
    client.post("/api/essai/1/refus?valeur=confidentiel")
    assert "valeur" in recorded[1].title
    assert "confidentiel" not in recorded[1].title


def test_browser_problem_drops_address_parameters(session, recorded):
    client = client_for(session, add_user(session, is_admin=False))
    response = client.post(
        "/api/problems/browser",
        json={"message": "TypeError: x", "page": "/plan?token=abc", "stack": "at Plan", "device": "iPhone"},
    )
    assert response.status_code == 204
    [problem] = recorded
    assert (problem.source, problem.location) == ("browser", "/plan")
    assert "iPhone" in problem.detail and "at Plan" in problem.detail


def test_list_and_resolution(session):
    for title in ("un", "deux"):
        store_problem(session, Problem("server", "error", title), now=NOW)
    client = client_for(session, add_user(session, is_admin=True))
    data = client.get("/api/admin/problems").json()
    assert (data["open_count"], data["resolved_count"]) == (2, 0)
    identifier = data["problems"][0]["id"]
    assert client.put(f"/api/admin/problems/{identifier}", json={"resolved": True}).status_code == 204
    assert client.get("/api/admin/problems").json()["open_count"] == 1
    resolved = client.get("/api/admin/problems?status=resolved").json()["problems"]
    assert [item["id"] for item in resolved] == [identifier]
    assert client.put(f"/api/admin/problems/{identifier}", json={"resolved": False}).status_code == 204
    assert client.post("/api/admin/problems/resolve-all").status_code == 204
    assert client.get("/api/admin/problems").json()["open_count"] == 0


def test_log_is_reserved_to_admins(session):
    client = client_for(session, add_user(session, is_admin=False))
    assert client.get("/api/admin/problems").status_code == 403
    assert client.post("/api/admin/problems/resolve-all").status_code == 403
    assert client.put(f"/api/admin/problems/{uuid4()}", json={"resolved": True}).status_code == 403


def test_task_lines_are_noted_and_still_printed(recorded, capsys):
    def main():
        print("[INFO] tout va bien")
        print("[AVERTISSEMENT] météo absente")
        print("[ERREUR] Synchronisation en échec")
        return 1

    assert run_logged_task("Synchro", main) == 1
    assert [(item.level, item.title, item.location) for item in recorded] == [
        ("warning", "météo absente", "Synchro"),
        ("error", "Synchronisation en échec", "Synchro"),
    ]
    assert "tout va bien" in capsys.readouterr().out


def test_silent_failure_and_crash_of_a_task(recorded):
    assert run_logged_task("Synchro", lambda: 3) == 3
    assert "code 3" in recorded[0].title

    def crash():
        raise RuntimeError("disque plein")

    with pytest.raises(RuntimeError):
        run_logged_task("Sauvegarde", crash)
    assert "disque plein" in recorded[1].title
    assert run_logged_task("Synchro", lambda: None) == 0
    assert len(recorded) == 2


def test_background_writer(session, monkeypatch):
    from opencoach.database import session as database_session

    monkeypatch.setattr(problem_log, "ENABLED", True)
    monkeypatch.setattr(database_session, "SessionLocal", lambda: Session(session.get_bind()))
    # Fil neuf : il lit la session remplacée ci-dessus.
    monkeypatch.setattr(problem_log, "_worker", None)
    problem_log.record_problem(Problem("server", "error", "écrit à part"))
    problem_log.flush()
    assert session.scalar(select(func.count()).select_from(ProblemReport)) == 1
