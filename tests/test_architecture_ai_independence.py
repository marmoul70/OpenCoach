"""Le moteur du coach reste déterministe : il ne dépend jamais d'une IA.

Depuis le 2026-12-19, seul CoachIA (discussion facultative, installée avec
``--ia``) appelle un modèle de langage, depuis ``integrations/coach_ai``,
``services/coach_ai`` et ``api/coach_ai.py``. L'ancien coach IA (modules
``ai_*``, routeur ``opencoach.api.ai``) ne doit pas revenir.
"""

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app" / "opencoach"
# Le moteur : ce qui calcule le plan, les séances, la forme et les conseils.
ENGINE_PACKAGES = ("coaching", "planning", "training", "physiology", "readiness", "races", "weather", "models")
AI_IMPORT = re.compile(r"^\s*(from|import)\s+(anthropic|openai|opencoach\.(integrations|services)\.coach_ai)\b", re.M)


def test_backend_does_not_register_the_old_ai_router():
    source = (APP / "api" / "app.py").read_text(encoding="utf-8")

    assert "opencoach.api.ai " not in source
    assert "opencoach.api.ai\n" not in source
    assert not (APP / "api" / "ai.py").exists()


def test_the_coach_engine_never_depends_on_an_ai():
    offenders = [
        str(path.relative_to(APP))
        for package in ENGINE_PACKAGES
        for path in (APP / package).rglob("*.py")
        if AI_IMPORT.search(path.read_text(encoding="utf-8"))
    ]

    assert offenders == []


def test_frontend_does_not_mount_the_old_ai_chat():
    source = (ROOT / "frontend" / "src" / "App.tsx").read_text(
        encoding="utf-8"
    )

    assert "CoachAIChat" not in source
