"""Identification du client pour le verrouillage du PIN."""

from __future__ import annotations

from starlette.requests import Request

from opencoach.api.auth import _client_key


def _requete(
    hote: str | None,
    entetes: dict[str, str] | None = None,
) -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/auth/login",
        "headers": [
            (cle.lower().encode(), valeur.encode())
            for cle, valeur in (entetes or {}).items()
        ],
        "client": (hote, 12345) if hote else None,
    }
    return Request(scope)


def test_entete_cloudflare_accepte_depuis_le_proxy_local() -> None:
    requete = _requete(
        "127.0.0.1",
        {"CF-Connecting-IP": "203.0.113.7"},
    )

    assert _client_key(requete) == "203.0.113.7"


def test_entete_cloudflare_accepte_depuis_le_proxy_local_ipv6() -> None:
    requete = _requete(
        "::1",
        {"CF-Connecting-IP": "203.0.113.7"},
    )

    assert _client_key(requete) == "203.0.113.7"


def test_entete_cloudflare_ignore_depuis_le_reseau() -> None:
    requete = _requete(
        "192.168.1.40",
        {"CF-Connecting-IP": "203.0.113.7"},
    )

    assert _client_key(requete) == "192.168.1.40"


def test_adresse_du_proxy_sans_entete() -> None:
    assert _client_key(_requete("127.0.0.1")) == "127.0.0.1"


def test_entete_vide_ignore() -> None:
    requete = _requete(
        "127.0.0.1",
        {"CF-Connecting-IP": "  "},
    )

    assert _client_key(requete) == "127.0.0.1"


def test_client_inconnu() -> None:
    assert _client_key(_requete(None)) == "unknown"
