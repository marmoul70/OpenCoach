"""Le schéma de l'API enregistré pour l'écran (``frontend/openapi.json``) suit le serveur.

S'il échoue : ``python -m opencoach.commands.export_openapi`` puis, dans ``frontend``, ``npm run api:types``
(la CI de l'écran vérifie que ``src/core/api/schema.ts`` est régénéré).
"""

from opencoach.commands.export_openapi import TARGET, openapi_text


def test_schema_openapi_a_jour():
    assert TARGET.exists(), "frontend/openapi.json manque : python -m opencoach.commands.export_openapi"
    assert TARGET.read_text(encoding="utf-8") == openapi_text(), (
        "Le schéma de l'API a changé : python -m opencoach.commands.export_openapi, puis npm run api:types dans frontend."
    )
