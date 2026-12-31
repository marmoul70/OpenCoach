"""Séance « en plus » : hors programme du coach.

Une séance ajoutée par l'athlète est de type ``supplementary``. Celles que
l'application crée elle-même gardent leur vrai type (renfo, test) pour s'afficher
et se lancer comme il faut, mais portent une marque dans leur prescription :
renfo fait en séance guidée, renfo en option, renfo ajouté au Plan, test de
terrain. Elles ne comptent jamais dans le programme (bilan, « 3/4 », cible).
"""

from __future__ import annotations

EXTRA_TYPE = "supplementary"
EXTRA_MARKERS = ("strength_log_id", "optional_strength", "generated_strength", "field_test")


def is_extra_session(session) -> bool:
    if getattr(session, "type", None) == EXTRA_TYPE:
        return True
    prescription = getattr(session, "prescription", None) or {}
    return isinstance(prescription, dict) and any(prescription.get(marker) for marker in EXTRA_MARKERS)
