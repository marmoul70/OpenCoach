"""Montres et capteurs COROS utilisés ces 7 derniers jours (outil ``queryDevices``).

COROS ne donne ni la batterie, ni la version du logiciel, ni le stockage :
seulement le nom, le modèle, le numéro de série et la fin de garantie.
L'identifiant Bluetooth n'est pas gardé (inutile à l'athlète).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date

DEVICES_TOOL = "queryDevices"


@dataclass(frozen=True, slots=True)
class CorosDevice:
    name: str
    model: str | None
    serial: str | None
    warranty_until: date | None


def _text(response: object) -> str:
    if isinstance(response, dict):
        parts = [item.get("text", "") for item in response.get("content", []) if isinstance(item, dict)]
        text = "\n".join(parts)
    else:
        text = str(response)
    # La réponse est parfois une chaîne JSON (guillemets et « \n » échappés).
    return text.strip().strip('"').replace("\\n", "\n")


_ITEM = re.compile(r"^\s*\d+\.\s+(.+?)\s*$")
_FIELD = re.compile(r"^\s*([A-Za-z ]+):\s*(.*?)\s*$")


def parse_devices(response: object) -> list[CorosDevice]:
    devices: list[dict[str, str]] = []
    for line in _text(response).splitlines():
        item = _ITEM.match(line)
        if item:
            devices.append({"name": item.group(1)})
            continue
        field = _FIELD.match(line)
        if field and devices:
            devices[-1][field.group(1).strip().lower()] = field.group(2)
    result = []
    for raw in devices:
        warranty = None
        match = re.match(r"(\d{4})-(\d{2})-(\d{2})", raw.get("warranty expires", ""))
        if match:
            warranty = date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
        result.append(CorosDevice(
            name=raw["name"],
            model=raw.get("model name") or None,
            serial=raw.get("serial number") or None,
            warranty_until=warranty,
        ))
    return result


def _normalized(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


def same_watch(model: str, brand: str | None, name: str | None) -> bool:
    """« PACE 4 Pro » (marque COROS) ↔ « COROS PACE 4 Pro »."""

    if not name:
        return False
    target = _normalized(name)
    own = _normalized(model)
    if not own:
        return False
    return own in target or _normalized(f"{brand or ''}{model}") in target or target in own
