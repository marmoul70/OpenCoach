"""CoachIA : compte IA par utilisateur, conversations et réponses au fil de l'eau.

Aucun test n'appelle le vrai Claude : un faux fournisseur, un faux programme
« claude » et un faux client Anthropic jouent leur rôle.
"""

import json
import os
import stat
import sys
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
from opencoach.database.base import Base
from opencoach.database.models import (
    Activity,
    AthleteProfile,
    CoachAIMessage,
    CoachAISettings,
    Race,
    TrainingSession,
    User,
)
from opencoach.database.session import get_db
from opencoach.integrations.coach_ai.anthropic_api import AnthropicApiProvider
from opencoach.integrations.coach_ai.base import ChatMessage, CoachAIError, Finished, TextDelta
from opencoach.integrations.coach_ai.claude_code import ClaudeCodeProvider, transcript
from opencoach.services.coach_ai import chat
from opencoach.services.coach_ai import settings as coach_settings
from opencoach.services.coach_ai.context import athlete_situation, page_details

TOKEN = "sk-ant-oat01-" + "a" * 40


class FakeProvider:
    """Répond « Bonjour » en deux morceaux et garde ce qu'il a reçu."""

    calls: list[dict] = []
    error: CoachAIError | None = None

    def __init__(self, account):
        self.account = account

    reply: list[str] | None = None

    def stream(self, *, system, messages, model):
        FakeProvider.calls.append({"system": system, "messages": messages, "model": model})
        if FakeProvider.reply is not None:
            for part in FakeProvider.reply:
                yield TextDelta(part)
            yield Finished(model="claude-test", usage={}, limits=None)
            return
        yield TextDelta("Bon")
        if FakeProvider.error is not None:
            raise FakeProvider.error
        yield TextDelta("jour")
        yield Finished(model="claude-test", usage={"output_tokens": 2}, limits={"five_hour": 0.3})


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("OPENCOACH_IA_ENABLED", "1")
    FakeProvider.calls = []
    FakeProvider.error = None
    FakeProvider.reply = None
    monkeypatch.setattr(coach_settings, "build_provider", FakeProvider)
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    people = []
    for _ in range(2):
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id, vma=15.0, max_heart_rate=190)
        db.add(profile)
        people.append((user, profile))
    today = date.today()
    db.add(TrainingSession(
        athlete_profile_id=people[0][1].id, date=today, type="threshold", title="Travail au seuil",
        description="3 × 10 min au seuil, 3 min de trot.", duration_minutes=60, status="planned",
    ))
    db.add(Race(
        athlete_profile_id=people[0][1].id, date=today + timedelta(days=40), name="Trail des essais",
        location="", race_type="trail", priority="A", distance_km=42.0, elevation_gain_m=1300.0, notes="",
    ))
    db.commit()
    current = {"index": 0}
    app = create_app()
    app.dependency_overrides[get_db] = lambda: Session(engine)
    app.dependency_overrides[get_current_user_id] = lambda: people[current["index"]][0].id
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: people[current["index"]][1].id
    yield SimpleNamespace(client=TestClient(app), db=db, people=people, current=current, engine=engine)
    db.close()


def _events(response):
    events = []
    for block in response.text.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def _connect(client, **extra):
    body = {"provider": "subscription", "secret": TOKEN, "model": "sonnet", **extra}
    return client.put("/api/coach-ai/settings", json=body)


def test_sans_installation_rien_n_existe(setup, monkeypatch):
    monkeypatch.delenv("OPENCOACH_IA_ENABLED")
    assert setup.client.get("/api/coach-ai/status").json()["installed"] is False
    assert _connect(setup.client).status_code == 404
    assert setup.client.post("/api/coach-ai/chat", json={"message": "Salut"}).status_code == 404
    assert setup.client.get("/api/coach-ai/conversations").status_code == 404


def test_le_jeton_est_chiffre_et_jamais_renvoye(setup):
    assert _connect(setup.client, secret="pas-un-jeton").status_code == 400
    response = _connect(setup.client)
    assert response.status_code == 200
    assert TOKEN not in response.text
    status = setup.client.get("/api/coach-ai/status").json()
    assert status["configured"] is True and status["provider"] == "subscription" and status["model"] == "sonnet"
    stored = setup.db.scalar(select(CoachAISettings))
    assert TOKEN.encode() not in stored.encrypted_secret
    # Changer de modèle sans recoller le jeton : gardé.
    assert setup.client.put("/api/coach-ai/settings", json={"provider": "subscription", "model": "opus"}).status_code == 200
    assert coach_settings.load_account(setup.db, setup.people[0][0].id).secret == TOKEN
    # Changer de mode exige la nouvelle clé : l'ancien jeton ne part jamais ailleurs.
    assert setup.client.put("/api/coach-ai/settings", json={"provider": "api_key"}).status_code == 400
    # Chaque compte a le sien : l'autre athlète n'a rien.
    setup.current["index"] = 1
    assert setup.client.get("/api/coach-ai/status").json()["configured"] is False


def test_sans_compte_branche_pas_de_discussion(setup):
    response = setup.client.post("/api/coach-ai/chat", json={"message": "Salut"})
    assert response.status_code == 409
    assert "Réglages → CoachIA" in response.json()["detail"]


def test_discussion_au_fil_de_l_eau_et_gardee(setup):
    _connect(setup.client)
    session_id = str(setup.db.scalar(select(TrainingSession)).id)
    response = setup.client.post(
        "/api/coach-ai/chat",
        json={"message": "Pourquoi cette séance ?", "page": {"kind": "session", "id": session_id}},
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    events = _events(response)
    assert [name for name, _ in events] == ["conversation", "delta", "delta", "done"]
    assert "".join(data["text"] for name, data in events if name == "delta") == "Bonjour"
    conversation_id = events[0][1]["id"]
    call = FakeProvider.calls[0]
    assert call["model"] == "sonnet"
    assert "Travail au seuil" in call["system"] and "Trail des essais" in call["system"]
    assert "3 × 10 min au seuil" in call["system"]  # page ouverte et consigne du jour
    assert "ni le code, ni la configuration" in call["system"]

    setup.client.post("/api/coach-ai/chat", json={"message": "Et demain ?", "conversation_id": conversation_id})
    assert [message.content for message in FakeProvider.calls[1]["messages"]] == [
        "Pourquoi cette séance ?", "Bonjour", "Et demain ?",
    ]
    detail = setup.client.get(f"/api/coach-ai/conversations/{conversation_id}").json()
    assert detail["title"] == "Pourquoi cette séance ?"
    assert [message["role"] for message in detail["messages"]] == ["user", "assistant", "user", "assistant"]

    # Les conversations sont à l'athlète : invisibles et fermées aux autres.
    setup.current["index"] = 1
    _connect(setup.client)
    assert setup.client.get(f"/api/coach-ai/conversations/{conversation_id}").status_code == 404
    assert setup.client.get("/api/coach-ai/conversations").json() == []
    assert setup.client.post(
        "/api/coach-ai/chat", json={"message": "Coucou", "conversation_id": conversation_id}
    ).status_code == 404


def test_une_erreur_est_expliquee_et_ecartee_de_la_memoire(setup):
    _connect(setup.client)
    FakeProvider.error = CoachAIError("La limite de ton abonnement Claude est atteinte.", "quota")
    events = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Salut"}))
    assert events[-1][0] == "error" and events[-1][1]["kind"] == "quota"
    stored = setup.db.scalars(select(CoachAIMessage).where(CoachAIMessage.role == "assistant")).all()
    assert stored[-1].meta["error"] == "quota"
    FakeProvider.error = None
    conversation_id = events[0][1]["id"]
    setup.client.post("/api/coach-ai/chat", json={"message": "Encore ?", "conversation_id": conversation_id})
    assert [message.content for message in FakeProvider.calls[-1]["messages"]] == ["Salut", "Encore ?"]


def test_effacer_les_conversations(setup):
    _connect(setup.client)
    first = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Un"}))[0][1]["id"]
    _events(setup.client.post("/api/coach-ai/chat", json={"message": "Deux"}))
    assert setup.client.delete(f"/api/coach-ai/conversations/{first}").status_code == 204
    assert [item["title"] for item in setup.client.get("/api/coach-ai/conversations").json()] == ["Deux"]
    assert setup.client.delete("/api/coach-ai/conversations").json() == {"deleted": 1}
    assert setup.db.scalars(select(CoachAIMessage)).all() == []


def test_situation_sans_donnees_de_forme(setup):
    # Pas de données de forme : la rubrique est omise, le reste est là.
    text = athlete_situation(setup.db, setup.people[0][1].id)
    assert "VMA 15 km/h" in text
    assert "Travail au seuil" in text and "Trail des essais" in text
    assert "pas noté" in text


def test_sortie_retrouvee_par_son_adresse(setup):
    # L'adresse d'une sortie porte le fournisseur et son identifiant, pas celui d'OpenCoach.
    owner, other = setup.people[0][1].id, setup.people[1][1].id
    setup.db.add(Activity(
        id=uuid4(), athlete_profile_id=owner, provider="coros", provider_activity_id="4242",
        name="Sortie du matin", sport_type="Run", start_at=datetime.now(timezone.utc),
        distance_m=10500, moving_time_seconds=3600,
    ))
    setup.db.commit()
    page = {"kind": "activity", "provider": "coros", "id": "4242"}
    text = page_details(setup.db, owner, page)
    assert text and "Sortie du matin" in text and "10.5 km" in text
    # Jamais la sortie d'un autre athlète.
    assert page_details(setup.db, other, page) is None
    assert page_details(setup.db, owner, {**page, "id": "inconnue"}) is None


def test_memoire_limitee_aux_derniers_echanges():
    messages = [
        CoachAIMessage(role="user" if index % 2 == 0 else "assistant", content=f"m{index}") for index in range(30)
    ]
    kept = chat.history(messages)
    assert len(kept) == chat.HISTORY_MESSAGES and kept[-1].content == "m29"


def _fake_claude(tmp_path, lines, exit_code=0):
    script = tmp_path / "claude"
    script.write_text(
        f"#!{sys.executable}\n"
        "import json, os, sys\n"
        "prompt = sys.stdin.read()\n"
        "seen = {'token': os.environ.get('CLAUDE_CODE_OAUTH_TOKEN'), 'home': os.environ.get('HOME'),\n"
        "        'api_key': os.environ.get('ANTHROPIC_API_KEY'), 'args': sys.argv[1:], 'prompt': prompt}\n"
        f"open({str(tmp_path / 'seen.json')!r}, 'w').write(json.dumps(seen))\n"
        f"for line in {lines!r}:\n"
        "    print(json.dumps(line), flush=True)\n"
        f"sys.exit({exit_code})\n"
    )
    script.chmod(script.stat().st_mode | stat.S_IEXEC)
    return script


def test_abonnement_claude_code_bride(tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "ne-doit-pas-passer")
    delta = {"type": "stream_event", "event": {"type": "content_block_delta", "delta": {"type": "text_delta", "text": "Salut"}}}
    limits = {"type": "rate_limit_event", "rate_limit_info": {"status": "allowed", "unifiedWindows": {"five_hour": {"utilization": 0.4}}}}
    result = {"type": "result", "is_error": False, "usage": {"output_tokens": 3}}
    script = _fake_claude(tmp_path, [{"type": "system", "subtype": "init", "model": "claude-sonnet-5-5"}, delta, limits, result])
    provider = ClaudeCodeProvider(TOKEN, binary=str(script))
    events = list(provider.stream(
        system="Consignes",
        messages=[ChatMessage("user", "Bonjour"), ChatMessage("assistant", "Salut"), ChatMessage("user", "Ça va ?")],
        model="sonnet",
    ))
    assert events == [TextDelta("Salut"), Finished(model="claude-sonnet-5-5", usage={"output_tokens": 3}, limits={"five_hour": 0.4})]
    seen = json.loads((tmp_path / "seen.json").read_text())
    assert seen["token"] == TOKEN and seen["api_key"] is None
    assert seen["home"] != os.environ.get("HOME") and not os.path.exists(seen["home"])  # dossier temporaire effacé
    args = seen["args"]
    assert args[args.index("--tools") + 1] == "" and "--strict-mcp-config" in args and "--no-session-persistence" in args
    assert seen["prompt"].endswith("Ça va ?") and "CoachIA : Salut" in seen["prompt"]


def test_abonnement_jeton_refuse(tmp_path):
    script = _fake_claude(tmp_path, [{"type": "result", "is_error": True, "result": "API Error: 401 Invalid bearer token"}])
    with pytest.raises(CoachAIError) as error:
        list(ClaudeCodeProvider(TOKEN, binary=str(script)).stream(system="", messages=[ChatMessage("user", "x")], model="opus"))
    assert error.value.kind == "auth" and "claude setup-token" in str(error.value)


def test_transcript_d_un_seul_message():
    assert transcript([ChatMessage("user", "Bonjour")]) == "Bonjour"


class FakeStream:
    def __init__(self, stop_reason="end_turn"):
        self.text_stream = iter(["Bon", "jour"])
        self._final = SimpleNamespace(
            stop_reason=stop_reason, model="claude-opus-5-5", usage=SimpleNamespace(input_tokens=10, output_tokens=2)
        )

    def get_final_message(self):
        return self._final


def _fake_client(requests, stop_reason="end_turn"):
    @contextmanager
    def opener(**request):
        requests.append(request)
        yield FakeStream(stop_reason)

    messages = SimpleNamespace(stream=opener)
    return SimpleNamespace(messages=messages, beta=SimpleNamespace(messages=messages))


def test_cle_api_au_fil_de_l_eau():
    requests = []
    provider = AnthropicApiProvider("sk-ant-api03-x", client_factory=lambda key: _fake_client(requests))
    events = list(provider.stream(
        system="Consignes", messages=[ChatMessage("assistant", "orphelin"), ChatMessage("user", "Salut")], model="opus",
    ))
    assert [event.text for event in events if isinstance(event, TextDelta)] == ["Bon", "jour"]
    assert events[-1].usage == {"input_tokens": 10, "output_tokens": 2}
    request = requests[0]
    assert request["model"] == "claude-opus-5-5" and request["fallbacks"] == "default"
    assert request["messages"] == [{"role": "user", "content": "Salut"}]
    list(provider.stream(system="", messages=[ChatMessage("user", "x")], model="haiku"))
    assert requests[1]["model"] == "claude-haiku-5-5" and "fallbacks" not in requests[1]


def test_cle_api_refus():
    provider = AnthropicApiProvider("sk-ant-api03-x", client_factory=lambda key: _fake_client([], "refusal"))
    with pytest.raises(CoachAIError) as error:
        list(provider.stream(system="", messages=[ChatMessage("user", "x")], model="sonnet"))
    assert error.value.kind == "refusal"


# --- Connexion à l'abonnement depuis OpenCoach (faux « claude setup-token ») ---

FAKE_TOKEN = "sk-ant-oat01-" + "Ab3_x-" * 15

SETUP_TOKEN_SCRIPT = r'''
import sys
assert sys.argv[1:] == ["setup-token"], sys.argv
# Comme le vrai : terminal en mode brut AVANT d'afficher le lien. Sinon, sur une machine
# chargée, le code et Entrée envoyés juste après le lien arrivaient en mode ligne, ensemble,
# et le faux attendait sans fin (test instable).
import os, time, tty
tty.setraw(0)
out = sys.stdout
url = "https://claude.ai/oauth/authorize?FAUXLIEN123"
out.write("\x1b[1mWelcome\x1b[1Cto\x1b[1CClaude\x1b[1CCode\x1b[0m\r\n")
out.write("Browser didn't open? Use the url below\r\n")
out.write("\x1b]8;id=1;" + url + "\x1b\\" + url + "\x1b]8;;\x1b\\\r\n")
out.write("Paste\x1b[1Ccode\x1b[1Chere\x1b[1Cif\x1b[1Cprompted\r\n> ")
out.flush()
# Un code arrivé avec Entrée est un collage : Entrée y reste comme du texte et la commande attend toujours.
typed = b""
while True:
    chunk = os.read(0, 4096)
    if not chunk:
        sys.exit(1)
    if chunk == b"\r":
        break
    typed += chunk.replace(b"\r", b"")
    # Comme le vrai : le code tapé s'affiche dans le champ.
    out.write(chunk.decode().replace("\r", "")); out.flush()
code = typed.decode().strip()
if code == "bon#code":
    out.write("\r\n\x1b[32mToken created\x1b[0m\r\nYour OAuth token:\r\n\r\n" + TOKEN + "\x1b[1CStore\x1b[1Cit\r\n")
    out.flush()
else:
    # Le vrai ne s'arrête pas : il propose de réessayer.
    out.write("\r\nOAuth error: That code wasn't accepted.\r\nPress Enter to retry\r\n")
    out.flush()
    time.sleep(120)
'''


@pytest.fixture
def fake_setup_token(tmp_path, monkeypatch):
    script = tmp_path / "claude"
    script.write_text(f"#!{sys.executable}\nTOKEN = {FAKE_TOKEN!r}\n" + SETUP_TOKEN_SCRIPT)
    script.chmod(0o700)
    monkeypatch.setenv("OPENCOACH_IA_CLAUDE_BIN", str(script))
    return script


def test_lecture_du_lien_et_du_jeton():
    from opencoach.integrations.coach_ai.subscription_login import find_token, find_url

    raw = "\x1b]8;id=1;https://claude.ai/oauth/authorize?abc\x1b\\https://claude.ai/oauth/authorize?abc\x1b]8;;\x1b\\"
    assert find_url(raw) == "https://claude.ai/oauth/authorize?abc"
    assert find_token("Token:\x1b[1C" + FAKE_TOKEN + "\x1b[1CStore") == FAKE_TOKEN
    assert find_token("rien ici") is None


def test_connexion_abonnement_depuis_opencoach(setup, fake_setup_token):
    started = setup.client.post("/api/coach-ai/subscription/login")
    assert started.status_code == 200
    assert started.json() == {"url": "https://claude.ai/oauth/authorize?FAUXLIEN123"}
    finished = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "bon#code", "model": "haiku"})
    assert finished.status_code == 200
    body = finished.json()
    assert body["configured"] and body["provider"] == "subscription" and body["model"] == "haiku"
    # Le jeton n'est jamais renvoyé, mais il est bien enregistré, chiffré.
    assert FAKE_TOKEN not in finished.text
    stored = setup.db.scalars(select(CoachAISettings)).one()
    assert FAKE_TOKEN.encode() not in stored.encrypted_secret
    account = coach_settings.load_account(setup.db, setup.people[0][0].id)
    assert account.secret == FAKE_TOKEN


def test_connexion_abonnement_code_refuse(setup, fake_setup_token):
    assert setup.client.post("/api/coach-ai/subscription/login").status_code == 200
    refused = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "mauvais"})
    assert refused.status_code == 400
    assert "refusé" in refused.json()["detail"]
    # Le parcours est terminé : il faut le relancer.
    again = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "bon#code"})
    assert again.status_code == 400 and "expiré" in again.json()["detail"]
    assert setup.db.scalars(select(CoachAISettings)).all() == []


def test_connexion_abonnement_email_jamais_envoye(setup, fake_setup_token):
    assert setup.client.post("/api/coach-ai/subscription/login").status_code == 200
    filled = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "athlete@example.com"})
    assert filled.status_code == 400 and "pas le code" in filled.json()["detail"]
    # Rien n'est parti à Claude : le parcours attend toujours le vrai code.
    finished = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "bon#code"})
    assert finished.status_code == 200


def test_connexion_abonnement_annulee(setup, fake_setup_token):
    assert setup.client.post("/api/coach-ai/subscription/login").status_code == 200
    assert setup.client.delete("/api/coach-ai/subscription/login").status_code == 204
    late = setup.client.post("/api/coach-ai/subscription/login/finish", json={"code": "bon#code"})
    assert late.status_code == 400


# --- Actions proposées par CoachIA, confirmées par l'athlète ---


def test_catalogue_et_codes_inconnus_ecartes():
    from opencoach.services.coach_ai.actions import build_catalog, extract_proposals

    session = SimpleNamespace(id=uuid4(), title="Seuil", date=date(2026, 12, 22), duration_minutes=60, status="planned", sport_type="Run")
    other = SimpleNamespace(title="Footing", date=date(2026, 12, 23))
    move = SimpleNamespace(kind="move", date=date(2026, 12, 24), other=None, warnings=(), recommended=True, score=82, planned=())
    swap = SimpleNamespace(kind="exchange", date=date(2026, 12, 23), other=other, warnings=("Deux grosses séances de suite",), recommended=False, score=40, planned=())
    catalog = build_catalog([session], change_options=lambda _s: [swap, move], swap_options=lambda _s: [])
    assert list(catalog.proposals) == ["D1-1", "D1-2", "A1"]  # le conseillé d'abord, puis l'annulation
    text = "\n".join(catalog.lines)
    assert "[[action:D1-1]] La déplacer au jeudi 24 déc. (placement 82 %, conseillé)" in text
    assert "L'inverser avec « Footing » du mercredi 23 déc." in text and "attention : Deux grosses" in text

    cleaned, found = extract_proposals("Voilà.\n[[action:D1-1]]\n[[action:Z9]]\n[[ action : D1-1 ]]\n[[action:A1]]", catalog)
    assert cleaned == "Voilà."
    assert [item.id for item in found] == ["D1-1", "A1"]
    assert found[0].target_date == "2026-12-24" and found[0].session_id == str(session.id)
    # Sans catalogue (actions coupées), aucun code ne donne de carte.
    assert extract_proposals("[[action:D1-1]] ok", None) == ("ok", [])


def test_catalogue_parcours_et_ressenti():
    from opencoach.services.coach_ai.actions import RouteChoice, build_catalog, extract_proposals

    run = SimpleNamespace(id=uuid4(), title="Footing", date=date(2026, 12, 22), duration_minutes=50, status="planned", sport_type="Run")
    renfo = SimpleNamespace(id=uuid4(), title="Renfo", date=date(2026, 12, 23), duration_minutes=30, status="planned", sport_type="Strength")
    trail = SimpleNamespace(id=uuid4(), title="Sortie longue", date=date(2026, 12, 24), duration_minutes=120, status="planned", sport_type="TrailRun")
    bois = RouteChoice("r-bois", "Boucle des bois", 10.24, 152.0)
    quai = RouteChoice("r-quai", "Les quais", 8.0)
    checkin = SimpleNamespace(energy_rating=3, pain_wellness_rating=4, illness=False, unavailable=False)
    catalog = build_catalog(
        [run, renfo, trail], change_options=lambda _s: [], swap_options=lambda _s: [],
        routes=[bois, quai], current_routes={str(trail.id): "r-quai"}, checkin=checkin, checkin_allowed=True,
    )
    text = "\n".join(catalog.lines)
    assert "Parcours 1 : « Boucle des bois » — 10,2 km, 152 m D+" in text
    assert "Parcours associé : « Les quais » ([[action:X3]] pour le retirer)" in text
    assert "Renfo" not in text  # pas de parcours pour une séance en salle
    assert "déjà noté aujourd'hui : énergie 3/5, bien-être 4/5" in text

    cleaned, found = extract_proposals(
        "Ok.\n[[action:P1-1]]\n[[action:P2-1]]\n[[action:P3-2]]\n[[action:P1-9]]\n[[action:X1]]\n[[action:R25M]]\n[[action:X3]]", catalog
    )
    assert cleaned == "Ok."
    # Renfo (2), parcours déjà associé (P3-2), parcours inexistant (9), rien à retirer (X1) : écartés ; 3 cartes au plus.
    assert [item.id for item in found] == ["P1-1", "R25M", "X3"]
    route, mood, unroute = found
    assert route.kind == "route" and route.route_id == "r-bois" and route.session_id == str(run.id)
    assert route.label == "Lui associer le parcours « Boucle des bois » (10,2 km, 152 m D+)"
    assert mood.kind == "checkin" and (mood.energy, mood.wellness, mood.illness, mood.unavailable) == (2, 5, True, None)
    assert mood.label == "Noter ton ressenti du jour : énergie 2/5, bien-être 5/5, malade"
    assert unroute.kind == "unroute" and unroute.session_id == str(trail.id)
    # Notes hors de 1 à 5 : pas de carte. Ressenti non permis : pas de carte non plus.
    assert extract_proposals("[[action:R60]] [[action:R06]]", catalog)[1] == []
    closed = build_catalog([run], change_options=lambda _s: [], swap_options=lambda _s: [])
    assert extract_proposals("[[action:R33]] [[action:P1-1]]", closed)[1] == []


def test_catalogue_rappels():
    from datetime import datetime, time

    from opencoach.services.coach_ai.actions import ReminderChoice, build_catalog, extract_proposals

    ventoux = ReminderChoice("rem-1", "Inscriptions du trail", date(2027, 2, 7), time(9, 0))
    now = datetime(2026, 12, 20, 15, 0)
    catalog = build_catalog([], change_options=lambda _s: [], swap_options=lambda _s: [], reminders=[ventoux], now=now)
    assert catalog.has_actions
    text = "\n".join(catalog.lines)
    assert "Rappel 1 : « Inscriptions du trail » — dimanche 7 févr. 2027 à 09:00" in text
    assert "[[rappel:nouveau|AAAA-MM-JJ|HH:MM|titre court]]" in text

    cleaned, found = extract_proposals(
        "C'est noté.\n[[rappel:1|2027-02-06|18h|Inscriptions du trail]]\n"
        "[[rappel:nouveau|2026-12-24|9:00|  Acheter des gels  ]]\n[[rappel:1|supprimer]]",
        catalog,
    )
    assert cleaned == "C'est noté."
    edit, new, delete = found
    assert edit.kind == "reminder_edit" and edit.reminder_id == "rem-1"
    assert (edit.remind_on, edit.remind_at, edit.reminder_title) == ("2027-02-06", "18:00", "Inscriptions du trail")
    assert edit.label == "Changer le rappel « Inscriptions du trail » : le samedi 6 févr. 2027 à 18:00"
    assert new.kind == "reminder_new" and new.reminder_id is None and new.reminder_title == "Acheter des gels"
    assert new.label == "Créer le rappel « Acheter des gels » le jeudi 24 déc. à 09:00"
    assert delete.kind == "reminder_delete" and delete.id == "Z1" and delete.reminder_id == "rem-1"

    invalid = (
        "[[rappel:nouveau|2026-12-20|14:00|Passé]]"  # déjà passé
        "[[rappel:2|2027-01-01|09:00|Inconnu]]"  # pas de rappel 2
        "[[rappel:1|2027-02-07|09:00|Inscriptions du trail]]"  # rien ne change
        "[[rappel:nouveau|2027-13-01|09:00|Date]]"  # date impossible
        "[[rappel:nouveau|2027-01-01|25:00|Heure]]"  # heure impossible
        "[[rappel:nouveau|2027-01-01|09:00|   ]]"  # sans titre
        "[[rappel:nouveau|2027-01-01|Sans heure]]"  # format incomplet
    )
    assert extract_proposals(invalid, catalog) == ("", [])
    # Sans l'heure du moment (rappels non permis) : aucune carte de rappel.
    closed = build_catalog([], change_options=lambda _s: [], swap_options=lambda _s: [], reminders=[ventoux])
    assert not closed.has_actions
    assert extract_proposals("[[rappel:nouveau|2027-01-01|09:00|Gels]]", closed)[1] == []


def test_rappel_propose_par_coachia(setup):
    _connect(setup.client)
    FakeProvider.reply = ["Je te le note.\n[[rappel:nouveau|2030-02-07|09:00|Ouverture des inscriptions]]"]
    events = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Rappelle-moi le 7 février 2030"}))
    assert "Rappels datés : aucun rappel à venir." in FakeProvider.calls[0]["system"]
    proposal = events[-1][1]["proposals"][0]
    assert proposal["kind"] == "reminder_new" and proposal["remind_on"] == "2030-02-07"
    created = setup.client.post(
        "/api/reminders",
        json={"title": proposal["reminder_title"], "remind_on": proposal["remind_on"], "remind_at": proposal["remind_at"]},
    )
    assert created.status_code == 201
    # Le rappel créé apparaît ensuite dans la liste donnée à CoachIA.
    FakeProvider.reply = ["Il est là."]
    setup.client.post("/api/coach-ai/chat", json={"message": "Et mes rappels ?"})
    assert "Rappel 1 : « Ouverture des inscriptions » — jeudi 7 févr. 2030 à 09:00" in FakeProvider.calls[-1]["system"]


def test_action_proposee_verifiee_puis_appliquee(setup):
    _connect(setup.client)
    FakeProvider.reply = ["Je te propose une forme plus courte.\n[[act", "ion:S1-2]]\n[[action:D9-9]]\n[[action:S1-2]]"]
    events = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Une autre forme ?"}))
    assert "[[action:S1-2]]" in FakeProvider.calls[0]["system"]
    done = events[-1][1]
    assert events[-1][0] == "done"
    assert done["content"] == "Je te propose une forme plus courte."
    assert [item["id"] for item in done["proposals"]] == ["S1-2"]  # code inconnu écarté, doublon retiré
    proposal = done["proposals"][0]
    assert proposal["kind"] == "swap" and proposal["swap_key"] and proposal["state"] is None
    conversation_id, message_id = events[0][1]["id"], done["message_id"]
    stored = setup.client.get(f"/api/coach-ai/conversations/{conversation_id}").json()["messages"][-1]
    assert stored["content"] == "Je te propose une forme plus courte." and stored["proposals"][0]["id"] == "S1-2"

    # L'athlète applique : la route habituelle accepte le choix calculé par OpenCoach.
    applied = setup.client.post(
        f"/api/training-sessions/{proposal['session_id']}/swap", json={"key": proposal["swap_key"]}
    )
    assert applied.status_code == 200
    noted = setup.client.put(f"/api/coach-ai/messages/{message_id}/proposals/S1-2", json={"state": "applied"})
    assert noted.status_code == 200 and noted.json()["state"] == "applied"
    assert setup.client.put(f"/api/coach-ai/messages/{message_id}/proposals/Z1", json={"state": "applied"}).status_code == 404

    # CoachIA se souvient de ce qui a été appliqué.
    FakeProvider.reply = ["Noté."]
    setup.client.post("/api/coach-ai/chat", json={"message": "Merci", "conversation_id": conversation_id})
    assert "appliquée" in FakeProvider.calls[-1]["messages"][1].content

    # Un autre athlète ne touche pas aux cartes.
    setup.current["index"] = 1
    assert setup.client.put(f"/api/coach-ai/messages/{message_id}/proposals/S1-2", json={"state": "declined"}).status_code == 404


def test_actions_coupees_par_l_athlete(setup):
    _connect(setup.client, actions_enabled=False)
    FakeProvider.reply = ["Essai [[action:S1-1]]"]
    events = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Change ma séance"}))
    system = FakeProvider.calls[0]["system"]
    assert "[[action:" not in system and "Tu ne peux pas modifier le plan" in system
    assert events[-1][1]["proposals"] == [] and events[-1][1]["content"] == "Essai"


def test_ton_choisi_par_l_athlete(setup):
    assert setup.client.put("/api/coach-ai/tone", json={"tone": "exigeant"}).status_code == 400  # pas encore branché
    _connect(setup.client)
    assert setup.client.get("/api/coach-ai/status").json()["tone"] == "equilibre"
    status = setup.client.put("/api/coach-ai/tone", json={"tone": "exigeant"}).json()
    assert status["tone"] == "exigeant"
    assert setup.client.put("/api/coach-ai/tone", json={"tone": "insultant"}).status_code == 422
    setup.client.post("/api/coach-ai/chat", json={"message": "Bilan ?"})
    system = FakeProvider.calls[-1]["system"]
    assert "coach sévère" in system and "jamais d'insulte" in system
    assert "conseille de consulter" in system  # la sécurité ne dépend pas du ton
    # Rebrancher le compte garde le ton.
    _connect(setup.client)
    assert setup.client.get("/api/coach-ai/status").json()["tone"] == "exigeant"


def test_memoire_proposee_validee_puis_rappelee(setup):
    _connect(setup.client)
    FakeProvider.reply = ["Noté, je ", "te propose de le garder. [[retenir:genou gauche sensible en descente]]",
                          " [[retenir:Genou gauche sensible en descente]] [[titre:Genou et descentes]]"]
    events = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Retiens que mon genou coince en descente"}))
    done = events[-1][1]
    assert "[[" not in done["content"] and done["title"] == "Genou et descentes"
    assert [(item["kind"], item["memory_text"]) for item in done["proposals"]] == [("memory", "Genou gauche sensible en descente")]
    assert setup.client.get("/api/coach-ai/conversations").json()[0]["title"] == "Genou et descentes"
    assert "première réponse" in FakeProvider.calls[-1]["system"]

    # Rien n'est retenu tant que l'athlète n'a pas validé la carte.
    assert setup.client.get("/api/coach-ai/memories").json() == []
    saved = setup.client.post("/api/coach-ai/memories", json={"text": done["proposals"][0]["memory_text"]}).json()
    assert setup.client.post("/api/coach-ai/memories", json={"text": "genou GAUCHE sensible en descente"}).json()["id"] == saved["id"]

    FakeProvider.reply = ["D'accord. [[retenir:Genou gauche sensible en descente]] [[titre:Autre titre]]"]
    conversation_id = events[0][1]["id"]
    done = _events(setup.client.post("/api/coach-ai/chat", json={"message": "Et alors ?", "conversation_id": conversation_id}))[-1][1]
    system = FakeProvider.calls[-1]["system"]
    assert "- Genou gauche sensible en descente" in system and "première réponse" not in system
    assert done["proposals"] == [] and done["title"] is None  # déjà retenue, titre gardé
    assert setup.client.get("/api/coach-ai/conversations").json()[0]["title"] == "Genou et descentes"

    # Notes personnelles : invisibles pour un autre compte, effaçables.
    setup.current["index"] = 1
    assert setup.client.get("/api/coach-ai/memories").json() == []
    assert setup.client.delete(f"/api/coach-ai/memories/{saved['id']}").status_code == 404
    setup.current["index"] = 0
    assert setup.client.delete(f"/api/coach-ai/memories/{saved['id']}").status_code == 204
    assert setup.client.get("/api/coach-ai/memories").json() == []


def test_recherche_dans_les_conversations(setup):
    _connect(setup.client)
    FakeProvider.reply = ["Pense à boire en côte. [[titre:Hydratation]]"]
    setup.client.post("/api/coach-ai/chat", json={"message": "Combien boire pendant le trail ?"})
    FakeProvider.reply = ["Dors bien. [[titre:Sommeil]]"]
    setup.client.post("/api/coach-ai/chat", json={"message": "Je dors mal"})
    titles = lambda q: [item["title"] for item in setup.client.get("/api/coach-ai/conversations", params={"q": q}).json()]  # noqa: E731
    assert titles("COTE") == ["Hydratation"]  # sans accents ni majuscules, dans les réponses aussi
    assert titles("dors") == ["Sommeil"]
    assert titles("") == ["Sommeil", "Hydratation"]
    assert titles("rien du tout") == []


def test_discussion_d_une_page_reprise(setup):
    # Rouvrir CoachIA sur la même séance reprend la discussion, au lieu d'en recommencer une.
    _connect(setup.client)
    session_id = str(setup.db.scalar(select(TrainingSession)).id)
    url = "/api/coach-ai/conversations/for-page"
    assert setup.client.get(url, params={"kind": "session", "id": session_id}).json() == {"id": None}
    events = _events(setup.client.post(
        "/api/coach-ai/chat",
        json={"message": "Comment s'est passée cette séance ?", "page": {"kind": "session", "id": session_id}},
    ))
    conversation_id = events[0][1]["id"]
    assert setup.client.get(url, params={"kind": "session", "id": session_id}).json() == {"id": conversation_id}
    assert setup.client.get(url, params={"kind": "session", "id": str(uuid4())}).json() == {"id": None}
    assert setup.client.get(url, params={"kind": "page", "id": "x"}).status_code == 422
    # Une sortie se reconnaît à son fournisseur et son identifiant.
    setup.client.post(
        "/api/coach-ai/chat",
        json={"message": "Et cette sortie ?", "page": {"kind": "activity", "provider": "coros", "id": "77"}},
    )
    found = setup.client.get(url, params={"kind": "activity", "id": "77", "provider": "coros"}).json()["id"]
    assert found and found != conversation_id
    assert setup.client.get(url, params={"kind": "activity", "id": "77", "provider": "fit"}).json() == {"id": None}
    # Jamais la discussion d'un autre athlète.
    setup.current["index"] = 1
    _connect(setup.client)
    assert setup.client.get(url, params={"kind": "session", "id": session_id}).json() == {"id": None}


def test_sortie_ouverte_avec_sa_seance_et_son_debrief(setup):
    owner = setup.people[0][1].id
    activity = Activity(
        id=uuid4(), athlete_profile_id=owner, provider="coros", provider_activity_id="5151",
        name="Seuil du mardi", sport_type="Run", start_at=datetime.now(timezone.utc),
        distance_m=12000, moving_time_seconds=4200,
    )
    setup.db.add(activity)
    page = {"kind": "activity", "provider": "coros", "id": "5151"}
    setup.db.commit()
    assert "Aucune séance du plan" in page_details(setup.db, owner, page)
    session = setup.db.scalar(select(TrainingSession))
    session.activity_id = activity.id
    session.status = "completed"
    setup.db.commit()
    text = page_details(setup.db, owner, page)
    assert "Séance prévue associée : Travail au seuil" in text
    assert "3 × 10 min au seuil" in text
    # La séance ouverte reprend aussi ce que la sortie apporte, sans erreur sans détail de la montre.
    assert "Travail au seuil" in page_details(setup.db, owner, {"kind": "session", "id": str(session.id)})
