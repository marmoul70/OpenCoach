"""Marqueur d'une séance échangée par l'athlète (conservée à la régénération)."""

from __future__ import annotations

SWAP_MARKER = "athlete_swap"


def is_athlete_swap(session) -> bool:
    prescription = getattr(session, "prescription", None)
    return isinstance(prescription, dict) and SWAP_MARKER in prescription
