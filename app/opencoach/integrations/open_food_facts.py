"""Fiche d'un produit d'après son code-barres (Open Food Facts).

Base libre et sans clé. Seul le code-barres est envoyé, rien sur
l'athlète. Toujours facultatif : sans réponse, l'étiquette se recopie.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product/{code}.json"
_FIELDS = "product_name,product_name_fr,brands,serving_quantity,product_quantity,nutriments"


def _positive(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if 0 < number < 100_000 else None


def parse_product(payload: dict[str, Any]) -> dict[str, Any] | None:
    """Nom, marque et valeurs par portion ; ``None`` si le produit est inconnu."""

    product = payload.get("product")
    if not isinstance(product, dict):
        return None
    name = str(product.get("product_name_fr") or product.get("product_name") or "").strip()
    if not name:
        return None
    nutriments = product.get("nutriments")
    nutriments = nutriments if isinstance(nutriments, dict) else {}
    serving = _positive(product.get("serving_quantity"))

    def per_serving(key: str) -> float | None:
        direct = _positive(nutriments.get(f"{key}_serving"))
        if direct is not None:
            return direct
        hundred = _positive(nutriments.get(f"{key}_100g"))
        return hundred * serving / 100 if hundred is not None and serving else None

    carbs = per_serving("carbohydrates")
    sodium_g = per_serving("sodium")
    return {
        "name": name[:120],
        "brand": str(product.get("brands") or "").split(",")[0].strip()[:80] or None,
        "carbohydrates_g": round(carbs, 1) if carbs and carbs <= 200 else None,
        "sodium_mg": round(sodium_g * 1000) if sodium_g and sodium_g <= 3 else None,
        "serving_weight_g": serving,
        "pack_weight_g": _positive(product.get("product_quantity")),
    }


def fetch_product(code: str, *, client: httpx.Client | None = None) -> dict[str, Any] | None:
    own = client is None
    client = client or httpx.Client(timeout=6.0, headers={"User-Agent": "nutrition-lookup/1.0"})
    try:
        response = client.get(PRODUCT_URL.format(code=code), params={"fields": _FIELDS})
        if response.status_code == 404:
            return None
        response.raise_for_status()
        payload = response.json()
        return parse_product(payload) if isinstance(payload, dict) else None
    except (httpx.HTTPError, ValueError):
        logger.info("Fiche produit indisponible (Open Food Facts).")
        return None
    finally:
        if own:
            client.close()
