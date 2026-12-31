"""Écrit le schéma OpenAPI du serveur dans ``frontend/openapi.json``.

L'écran en tire ses types (``npm run api:types`` → ``src/core/api/schema.ts``) : une réponse qui change
côté serveur casse la compilation de l'écran au lieu d'une page en production.
``tests/test_openapi_schema.py`` échoue si le fichier n'est plus à jour : relancer
``python -m opencoach.commands.export_openapi`` puis ``npm run api:types``.
"""

from __future__ import annotations

import json
from pathlib import Path

TARGET = Path(__file__).resolve().parents[3] / "frontend" / "openapi.json"


def openapi_text() -> str:
    from opencoach.api.app import app

    spec = app.openapi()
    # Version de l'application retirée : elle change à chaque livraison sans rien changer aux types.
    spec.get("info", {}).pop("version", None)
    return json.dumps(spec, ensure_ascii=False, indent=1, sort_keys=True) + "\n"


def main() -> None:
    TARGET.write_text(openapi_text(), encoding="utf-8")
    print(f"Schéma écrit : {TARGET}")


if __name__ == "__main__":
    main()
