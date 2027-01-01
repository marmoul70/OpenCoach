"""Fiche publique d'un article de sport d'après son code-barres.

Deux bases gratuites et sans clé : UPCitemdb (bonne pour les chaussures, 100 recherches
par jour pour tout le serveur) puis Open Products Facts. Seul le code-barres est envoyé,
rien sur l'athlète. Toujours facultatif : sans réponse, le formulaire se remplit à la main.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from opencoach.equipment.barcode_product import ProductGuess, guess_product

logger = logging.getLogger(__name__)

UPCITEMDB_URL = "https://api.upcitemdb.com/prod/trial/lookup"
OPEN_PRODUCTS_URL = "https://world.openproductsfacts.org/api/v2/product/{code}.json"
_FIELDS = "product_name,product_name_fr,brands,categories,categories_tags"
_CACHE_SECONDS = 24 * 3600
_CACHE_SIZE = 500
_cache: dict[str, tuple[float, ProductGuess | None]] = {}


class ProductLookupUnavailable(Exception):
    """Aucune base n'a pu répondre (réseau, limite du jour) : à ne pas confondre avec « inconnu »."""


def clear_product_cache() -> None:
    _cache.clear()


def _text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def parse_upcitemdb(payload: Any) -> ProductGuess | None:
    items = payload.get("items") if isinstance(payload, dict) else None
    item = items[0] if isinstance(items, list) and items and isinstance(items[0], dict) else None
    if item is None:
        return None
    return guess_product(
        title=_text(item.get("title")), brand=_text(item.get("brand")),
        category=_text(item.get("category")), size=_text(item.get("size")),
    )


def parse_open_products(payload: Any) -> ProductGuess | None:
    product = payload.get("product") if isinstance(payload, dict) else None
    if not isinstance(product, dict):
        return None
    tags = product.get("categories_tags")
    tags = [tag.split(":")[-1] for tag in tags if isinstance(tag, str)] if isinstance(tags, list) else []
    return guess_product(
        title=_text(product.get("product_name_fr")) or _text(product.get("product_name")),
        brand=_text(product.get("brands")), category=" ".join([_text(product.get("categories")), *tags]),
    )


def _from_upcitemdb(client: httpx.Client, code: str) -> ProductGuess | None:
    response = client.get(UPCITEMDB_URL, params={"upc": code})
    # Un code mal formé pour cette base (400, 404) est un code inconnu, pas une panne.
    if response.status_code in {400, 404}:
        return None
    response.raise_for_status()
    return parse_upcitemdb(response.json())


def _from_open_products(client: httpx.Client, code: str) -> ProductGuess | None:
    response = client.get(OPEN_PRODUCTS_URL.format(code=code), params={"fields": _FIELDS})
    # Redirection = produit d'une autre base (alimentaire) : pas du matériel.
    if response.status_code == 404 or response.is_redirect:
        return None
    response.raise_for_status()
    return parse_open_products(response.json())


def find_product(code: str, *, client: httpx.Client | None = None) -> ProductGuess | None:
    """Article trouvé, ``None`` s'il est inconnu ; lève ``ProductLookupUnavailable`` si une base manque à l'appel."""

    kept = _cache.get(code)
    if kept is not None and time.monotonic() - kept[0] < _CACHE_SECONDS:
        return kept[1]
    own = client is None
    client = client or httpx.Client(timeout=5.0, headers={"User-Agent": "gear-lookup/1.0"})
    failed = False
    guess = None
    try:
        for source in (_from_upcitemdb, _from_open_products):
            try:
                guess = source(client, code)
            except (httpx.HTTPError, ValueError) as exc:
                failed = True
                logger.info("Base de codes-barres indisponible (%s).", type(exc).__name__)
                continue
            if guess is not None:
                break
    finally:
        if own:
            client.close()
    if guess is None and failed:
        raise ProductLookupUnavailable
    if len(_cache) >= _CACHE_SIZE:
        _cache.pop(next(iter(_cache)))
    _cache[code] = (time.monotonic(), guess)
    return guess
