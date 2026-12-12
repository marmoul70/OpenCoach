"""Marqueurs des choix de l'athlète, conservés quand le plan est recalculé."""

from __future__ import annotations

# Séance échangée contre une autre de la bibliothèque.
SWAP_MARKER = "athlete_swap"
# Séance déplacée ou inversée : la valeur est sa date d'origine.
MOVE_MARKER = "athlete_move"


def _has_marker(session, marker: str) -> bool:
    prescription = getattr(session, "prescription", None)
    return isinstance(prescription, dict) and marker in prescription


def is_athlete_swap(session) -> bool:
    return _has_marker(session, SWAP_MARKER)


def is_athlete_move(session) -> bool:
    return _has_marker(session, MOVE_MARKER)


def mark_moved(session) -> None:
    """Retient que l'athlète a choisi la date de cette séance."""

    if isinstance(session.prescription, dict):
        session.prescription = {
            MOVE_MARKER: session.date.isoformat(),
            **session.prescription,
        }
