from fastapi import FastAPI
from fastapi.testclient import TestClient

from opencoach.api.rate_limit_middleware import RateLimitMiddleware
from opencoach.services.rate_limits import RULES, RateLimiter, _readable_wait


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def test_fenetre_glissante_par_compte_et_par_regle():
    clock = Clock()
    limiter = RateLimiter(clock=clock)
    path = "/api/integrations/coros/sync"
    for _ in range(12):
        assert limiter.check("a", "POST", path) is None
    refusal = limiter.check("a", "POST", path)
    assert refusal is not None and refusal.rule.name == "synchro"
    assert refusal.message == "Trop de synchros demandées : réessaie dans 10 min."
    # Un autre compte n'est pas touché, une autre règle non plus.
    assert limiter.check("b", "POST", path) is None
    assert limiter.check("a", "GET", "/api/routes/places") is None
    # Un refus n'est pas compté : la plus ancienne sort de la fenêtre, on repasse.
    clock.now += 600
    assert limiter.check("a", "POST", path) is None


def test_la_lecture_n_est_pas_comptee_comme_une_synchro():
    limiter = RateLimiter(clock=Clock())
    for _ in range(50):
        assert limiter.check("a", "GET", "/api/integrations/coros/sync/status/x") is None


def test_filet_general():
    limiter = RateLimiter(clock=Clock())
    general = next(rule for rule in RULES if rule.name == "général")
    for _ in range(general.limit):
        assert limiter.check("a", "GET", "/api/activities") is None
    refusal = limiter.check("a", "GET", "/api/races")
    assert refusal is not None and refusal.rule.name == "général"
    # La session et les conditions passent toujours : l'application reste ouverte.
    for path in ("/api/auth/session", "/api/auth/setup-status", "/api/account/terms", "/api/health"):
        assert limiter.check("a", "GET", path) is None, path
    assert limiter.check("a", "GET", "/api/auth/sessions") is not None


def test_les_regles_reconnaissent_leurs_routes():
    cases = {
        ("POST", "/api/integrations/intervals/sync/initial/start"): "synchro",
        ("POST", "/api/integrations/intervals/connection/test-saved"): "essai",
        ("POST", "/api/admin/monitoring/test/backup"): "essai",
        ("POST", "/api/integrations/coros/workouts/abc/push"): "envoi COROS",
        ("POST", "/api/routes/abc/coros"): "envoi COROS",
        ("POST", "/api/activities/abc/detail/fetch"): "détail COROS",
        ("POST", "/api/activities/import-fit"): "import",
        ("GET", "/api/nutrition/barcode/3017620422003"): "code-barres",
        ("POST", "/api/coach-ai/chat"): "CoachIA",
    }
    for (method, path), name in cases.items():
        names = [rule.name for rule in RULES if method in rule.methods and rule.pattern.search(path)]
        assert names[0] == name and names[-1] == "général", (path, names)


def test_attente_ecrite_comme_on_la_dit():
    assert _readable_wait(42) == "42 s"
    assert _readable_wait(61) == "2 min"
    assert _readable_wait(3600) == "1 h"
    assert _readable_wait(5400) == "1 h 30"


def test_middleware_repond_429_avec_le_delai(monkeypatch):
    limiter = RateLimiter(clock=Clock())
    monkeypatch.setattr("opencoach.api.rate_limit_middleware.limiter", limiter)
    app = FastAPI()

    @app.post("/api/season-review/email")
    def email():
        return {"sent": True}

    client = TestClient(_with_identity(RateLimitMiddleware(app)))
    for _ in range(5):
        assert client.post("/api/season-review/email").status_code == 200
    response = client.post("/api/season-review/email")
    assert response.status_code == 429
    assert response.json()["detail"].startswith("Trop d'e-mails envoyés : réessaie dans")
    assert int(response.headers["retry-after"]) > 0


def _with_identity(app):
    async def wrapped(scope, receive, send):
        if scope["type"] == "http":
            scope.setdefault("state", {})["user_id"] = "compte-a"
        await app(scope, receive, send)

    return wrapped


def test_sans_compte_rien_n_est_limite(monkeypatch):
    limiter = RateLimiter(clock=Clock())
    monkeypatch.setattr("opencoach.api.rate_limit_middleware.limiter", limiter)
    app = FastAPI()

    @app.post("/api/season-review/email")
    def email():
        return {"sent": True}

    client = TestClient(RateLimitMiddleware(app))
    for _ in range(10):
        assert client.post("/api/season-review/email").status_code == 200


def test_dans_l_application_la_limite_connait_le_compte(monkeypatch):
    import re

    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import create_app
    from opencoach.database.base import Base
    from opencoach.database.session import get_db
    from opencoach.services.rate_limits import Rule

    rule = Rule("essai", frozenset({"GET"}), re.compile(r"^/api/races$"), 2, 60, "Trop de lectures")
    limiter = RateLimiter(rules=(rule,), clock=Clock())
    monkeypatch.setattr("opencoach.api.rate_limit_middleware.limiter", limiter)
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    app = create_app()

    def database():
        session = factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = database
    client = TestClient(app, raise_server_exceptions=False)
    statuses = [client.get("/api/races").status_code for _ in range(3)]
    assert statuses[2] == 429 and 429 not in statuses[:2]
    assert client.get("/api/health").status_code == 200
