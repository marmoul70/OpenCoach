"""Documents de l'athlète : champs permis par type et rappels de fin de validité (règles pures).

Pièce d'identité et licence : un rappel un mois puis une semaine avant la fin, et
à l'expiration (si elle date de moins d'une semaine). Chaque rappel ne part qu'une fois.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

KINDS = ("identity", "licence", "emergency")
FILE_SIDES = {"identity": ("front", "back"), "licence": ("front",), "emergency": ()}
EXPIRING_KINDS = ("identity", "licence")

IDENTITY_TYPES = {
    "id_card": "Carte d'identité",
    "passport": "Passeport",
    "residence_permit": "Titre de séjour",
    "driving_licence": "Permis de conduire",
}

# Champs texte permis et longueur maximale.
FIELDS: dict[str, dict[str, int]] = {
    "identity": {"doc_type": 30, "number": 40, "last_name": 80, "first_names": 120},
    "licence": {"federation": 60, "club": 120, "number": 40},
    "emergency": {
        "name": 120, "relation": 60, "phone": 30,
        "second_name": 120, "second_phone": 30,
        "blood_type": 10, "allergies": 300, "treatment": 300,
    },
}

KIND_LABELS = {"identity": "pièce d'identité", "licence": "licence", "emergency": "personne à prévenir"}


def clean_fields(kind: str, raw: dict[str, object]) -> dict[str, str]:
    """Garde les champs connus, sans espaces en trop ; lève ValueError si trop long ou type inconnu."""

    allowed = FIELDS[kind]
    result: dict[str, str] = {}
    for key, value in raw.items():
        if key not in allowed or value is None:
            continue
        text = " ".join(str(value).split())
        if not text:
            continue
        if len(text) > allowed[key]:
            raise ValueError(f"Champ trop long : {key} ({allowed[key]} caractères au plus).")
        result[key] = text
    if kind == "identity" and "doc_type" in result and result["doc_type"] not in IDENTITY_TYPES:
        raise ValueError("Type de pièce inconnu.")
    return result


@dataclass(frozen=True)
class DocumentAlert:
    key: str
    title: str
    body: str


def document_label(kind: str, fields: dict[str, str]) -> str:
    if kind == "identity":
        return IDENTITY_TYPES.get(fields.get("doc_type", ""), "Pièce d'identité")
    if kind == "licence":
        federation = fields.get("federation")
        return f"Licence {federation}" if federation else "Licence"
    return "Personne à prévenir"


def document_alert(kind: str, label: str, expires_on: date | None, today: date, already: set[str]) -> DocumentAlert | None:
    """Rappel dû aujourd'hui, ou None. ``expires_on`` = dernier jour de validité."""

    if kind not in EXPIRING_KINDS or expires_on is None:
        return None
    days = (expires_on - today).days
    stamp = expires_on.isoformat()
    candidates: list[DocumentAlert] = []
    if days < 0 and days >= -7:
        candidates.append(DocumentAlert(f"expired:{stamp}", f"{label} expirée", f"Ta {label.lower()} n'est plus valable depuis le {_fr(expires_on)}. Pense à la renouveler avant tes prochaines inscriptions."))
    elif 0 <= days <= 7:
        candidates.append(DocumentAlert(f"week:{stamp}", f"{label} : fin dans {days} jour{'s' if days > 1 else ''}" if days else f"{label} : dernier jour", f"Valable jusqu'au {_fr(expires_on)}."))
    elif 7 < days <= 30:
        candidates.append(DocumentAlert(f"month:{stamp}", f"{label} : fin dans un mois", f"Valable jusqu'au {_fr(expires_on)}. Les délais de renouvellement peuvent être longs, anticipe."))
    for alert in candidates:
        if alert.key not in already:
            return alert
    return None


def expiry_status(expires_on: date | None, today: date) -> str:
    """valid, soon (30 jours ou moins), expired, unknown."""

    if expires_on is None:
        return "unknown"
    if expires_on < today:
        return "expired"
    if expires_on - today <= timedelta(days=30):
        return "soon"
    return "valid"


_MONTHS = ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre")


def _fr(day: date) -> str:
    return f"{'1er' if day.day == 1 else day.day} {_MONTHS[day.month - 1]} {day.year}"
