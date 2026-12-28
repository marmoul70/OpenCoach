"""Marqueurs des choix de l'athlète, conservés quand le plan est recalculé."""

from __future__ import annotations

# Séance échangée contre une autre de la bibliothèque.
SWAP_MARKER = "athlete_swap"
# Séance déplacée ou inversée : la valeur est sa date d'origine.
MOVE_MARKER = "athlete_move"
# Échauffement allongé par l'athlète pour rejoindre une côte : {"from": min, "to": min}.
WARMUP_MARKER = "warmup_extended"


def _has_marker(session, marker: str) -> bool:
    prescription = getattr(session, "prescription", None)
    return isinstance(prescription, dict) and marker in prescription


def is_athlete_swap(session) -> bool:
    return _has_marker(session, SWAP_MARKER)


def is_athlete_move(session) -> bool:
    return _has_marker(session, MOVE_MARKER)


def is_athlete_warmup(session) -> bool:
    return _has_marker(session, WARMUP_MARKER)


def with_athlete_warmup(session, existing):
    """La séance recalculée, avec l'échauffement validé par l'athlète remis.

    Seulement si la nouvelle séance a un bloc d'échauffement plus court ; sa
    durée grandit d'autant. Le repère est gardé pour les recalculs suivants.
    """

    from dataclasses import replace

    marker = (existing.prescription or {}).get(WARMUP_MARKER)
    prescription = dict(session.prescription or {})
    if not isinstance(marker, dict) or not isinstance(marker.get("to"), int):
        return session
    blocks = [dict(block) if isinstance(block, dict) else block for block in prescription.get("blocks") or []]
    warmup = next((block for block in blocks if isinstance(block, dict) and block.get("phase") == "warmup"), None)
    if warmup is None:
        return session
    current = int(warmup.get("duration_minutes") or 0)
    if current >= marker["to"]:
        return session
    warmup["duration_minutes"] = marker["to"]
    prescription["blocks"] = blocks
    prescription[WARMUP_MARKER] = {"from": current, "to": marker["to"]}
    return replace(
        session,
        prescription=prescription,
        duration_minutes=(session.duration_minutes or 0) + marker["to"] - current,
    )


def mark_moved(session) -> None:
    """Retient que l'athlète a choisi la date de cette séance."""

    if isinstance(session.prescription, dict):
        session.prescription = {
            MOVE_MARKER: session.date.isoformat(),
            **session.prescription,
        }
