"""Actions que CoachIA peut proposer, toujours confirmées par l'athlète.

CoachIA ne choisit jamais une date ni une séance lui-même : OpenCoach calcule
d'abord, avec ses propres règles, les choix permis pour chaque séance des
prochains jours (déplacer, inverser ou annuler : ``session_change`` en mode
« plan » ; changer la séance : ``session_swap``). Chaque choix reçoit un code ;
CoachIA ne peut que citer un code de cette liste. Le serveur écarte tout code
inconnu, et l'athlète applique ou refuse chaque carte. L'application repasse
par les routes habituelles, qui recalculent tout avant d'écrire.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, field
from datetime import date, timedelta

from opencoach.models import TrainingSession
from opencoach.services.session_swap import main_summary

logger = logging.getLogger(__name__)

HORIZON_DAYS = 6
MAX_SESSIONS = 7
MAX_CHANGES_PER_SESSION = 4
MAX_SWAPS_PER_SESSION = 3
MAX_PROPOSALS_PER_ANSWER = 3

# Écrit par CoachIA, seul sur sa ligne : [[action:D1-2]].
MARKER = re.compile(r"\[\[\s*action\s*:\s*([A-Za-z0-9-]{1,12})\s*\]\]")

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = ("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")

PROMPT_RULES = """Tu ne modifies rien toi-même. Tu peux seulement proposer à l'athlète une à trois actions de la liste ci-dessous, et aucune autre :
- uniquement si l'athlète demande de changer une séance, ou si sa forme le justifie clairement ;
- écris le code de l'action seul sur sa ligne, exactement comme dans la liste, par exemple [[action:D1-1]] ;
- l'athlète verra une carte avec « Appliquer » ou « Non merci » : ne dis jamais que c'est fait, et n'invente ni code, ni date, ni séance ;
- si rien dans la liste ne convient, dis-le simplement."""


def short_day(day: date) -> str:
    return f"{_DAYS[day.weekday()]} {day.day} {_MONTHS[day.month - 1]}"


@dataclass(frozen=True, slots=True)
class Proposal:
    """Une action précise, calculée par OpenCoach, que l'athlète peut appliquer."""

    id: str
    kind: str  # "move", "exchange", "cancel" ou "swap"
    session_id: str
    session_title: str
    session_date: str
    label: str
    target_date: str | None = None
    swap_key: str | None = None
    warnings: tuple[str, ...] = ()

    def to_dict(self) -> dict:
        data = asdict(self)
        data["warnings"] = list(self.warnings)
        return data


@dataclass(slots=True)
class ActionCatalog:
    proposals: dict[str, Proposal] = field(default_factory=dict)
    lines: list[str] = field(default_factory=list)


def _session_heading(index: int, session: TrainingSession) -> str:
    duration = f" ({session.duration_minutes} min)" if session.duration_minutes else ""
    return f"Séance {index} — {short_day(session.date)} : {session.title}{duration}"


def _change_label(option) -> str:
    if option.kind == "exchange" and option.other is not None:
        return f"L'inverser avec « {option.other.title} » du {short_day(option.other.date)}"
    label = f"La déplacer au {short_day(option.date)}"
    if option.planned:
        label += " (avec " + ", ".join(f"« {item.title} »" for item in option.planned) + " déjà prévue ce jour-là)"
    return label


def _details(option) -> str:
    notes = []
    if option.score is not None:
        notes.append(f"placement {option.score} %")
    if option.recommended:
        notes.append("conseillé")
    text = f" ({', '.join(notes)})" if notes else ""
    if option.warnings:
        text += " — attention : " + " ; ".join(option.warnings)
    return text


def build_catalog(
    sessions: Sequence[TrainingSession],
    *,
    change_options: Callable[[TrainingSession], Sequence],
    swap_options: Callable[[TrainingSession], Sequence],
) -> ActionCatalog:
    """Choix permis pour chaque séance prévue, numérotés pour CoachIA."""

    catalog = ActionCatalog(lines=["# Actions possibles"])
    for index, session in enumerate(sessions[:MAX_SESSIONS], start=1):
        entries: list[tuple[Proposal, str]] = []
        common = {
            "session_id": str(session.id),
            "session_title": session.title,
            "session_date": session.date.isoformat(),
        }
        try:
            changes = list(change_options(session))
        except Exception:  # séance non modifiable (faite, passée…) : pas de proposition
            changes = []
        ranked = sorted(changes, key=lambda option: (not option.recommended, -(option.score or 0), option.date))
        for number, option in enumerate(ranked[:MAX_CHANGES_PER_SESSION], start=1):
            proposal = Proposal(
                id=f"D{index}-{number}",
                kind=option.kind,
                label=_change_label(option),
                target_date=option.date.isoformat(),
                warnings=tuple(option.warnings),
                **common,
            )
            entries.append((proposal, _details(option)))
        if changes:
            entries.append((Proposal(id=f"A{index}", kind="cancel", label="L'annuler", **common), ""))
        try:
            swaps = list(swap_options(session))
        except Exception:  # séance sans autre forme possible
            swaps = []
        for number, option in enumerate(swaps[:MAX_SWAPS_PER_SESSION], start=1):
            candidate = option.session
            duration = f" ({candidate.duration_minutes} min)" if candidate.duration_minutes else ""
            # Deux variantes portent souvent le même titre : le corps de la séance les distingue.
            summary = " ".join(main_summary(candidate).split())
            if len(summary) > 90:
                summary = summary[:89].rstrip() + "…"
            proposal = Proposal(
                id=f"S{index}-{number}",
                kind="swap",
                label=f"La remplacer par « {candidate.title} »{duration}" + (f" : {summary}" if summary else ""),
                swap_key=option.key,
                **common,
            )
            entries.append((proposal, ""))
        if not entries:
            continue
        catalog.lines.append(_session_heading(index, session))
        for proposal, details in entries:
            catalog.proposals[proposal.id] = proposal
            catalog.lines.append(f"  [[action:{proposal.id}]] {proposal.label}{details}")
    return catalog


def upcoming_sessions(sessions: Sequence[TrainingSession], today: date) -> list[TrainingSession]:
    last = today + timedelta(days=HORIZON_DAYS)
    kept = [session for session in sessions if session.status == "planned" and today <= session.date <= last]
    return sorted(kept, key=lambda session: (session.date, session.title))[:MAX_SESSIONS]


def extract_proposals(text: str, catalog: ActionCatalog | None) -> tuple[str, list[Proposal]]:
    """Retire les codes du texte et garde les propositions connues, sans doublon."""

    found: list[Proposal] = []
    for code in MARKER.findall(text):
        proposal = catalog.proposals.get(code) if catalog else None
        if proposal is None:
            if catalog is not None:
                logger.info("CoachIA : code d'action inconnu écarté (%s)", code[:12])
            continue
        if proposal not in found and len(found) < MAX_PROPOSALS_PER_ANSWER:
            found.append(proposal)
    cleaned = MARKER.sub("", text)
    cleaned = re.sub(r"[ \t]+\n", "\n", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned, found


def history_note(proposals: list[dict]) -> str:
    """Rappel des cartes déjà montrées, pour que CoachIA sache ce qu'il a proposé."""

    states = {"applied": "appliquée", "declined": "refusée"}
    lines = []
    for item in proposals:
        state = states.get(item.get("state") or "", "pas encore choisie")
        lines.append(f"(Proposition « {item.get('label')} » pour « {item.get('session_title')} » : {state}.)")
    return "\n".join(lines)
