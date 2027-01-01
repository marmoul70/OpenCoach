"""Bilan d'un bloc d'entraînement : ce qui a bougé, ce qui stagne, la suite.

Un bloc = les semaines de charge jusqu'à la semaine allégée qui les fait
assimiler (six semaines au plus). Les mesures du bloc sont comparées à celles
d'avant, avec une marge sous laquelle on ne parle pas de changement.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.weekly.training_focus import (
    BALANCED,
    CLIMB,
    ENDURANCE,
    FOCUS_LABELS,
    THRESHOLD,
    VMA,
)

MAX_BLOCK_WEEKS = 6
MIN_REVIEW_WEEKS = 3
# En dessous, le bloc est trop troué pour en tirer une conclusion.
MIN_DONE_SHARE = 0.6
# Aujourd'hui : du dimanche soir au mercredi, comme le bilan de la semaine.
TODAY_DAYS = 3

THRESHOLD_MARGIN_SECONDS = 5
VMA_MARGIN = 0.2
DRIFT_MARGIN = 3.0
CLIMB_MARGIN_PERCENT = 5.0
RESTING_MARGIN = 2.0

BETTER, STABLE, WORSE = "better", "stable", "worse"


@dataclass(frozen=True, slots=True)
class PlanWeek:
    week_start: date
    week_type: str | None
    focus: str | None = None


@dataclass(frozen=True, slots=True)
class Block:
    weeks: tuple[PlanWeek, ...]
    # Terminé : semaine allégée ou affûtage passé, durée maximale, ou trou.
    closed: bool

    @property
    def start(self) -> date:
        return self.weeks[0].week_start

    @property
    def end(self) -> date:
        return self.weeks[-1].week_start + timedelta(days=6)

    @property
    def focus(self) -> str | None:
        return next((week.focus for week in reversed(self.weeks) if week.focus), None)


@dataclass(frozen=True, slots=True)
class BlockFacts:
    block: Block
    today: date
    planned: int
    completed: int
    minutes_per_week: float
    previous_minutes_per_week: float | None = None
    longest_minutes: int | None = None
    previous_longest_minutes: int | None = None
    races: tuple[str, ...] = ()
    # % de vitesse de montée en plus à cœur égal.
    climb_change: float | None = None
    # Dérive du cœur en sortie longue : avant, pendant le bloc.
    drift: tuple[float, float] | None = None
    # Allure au seuil de la montre (s/km) : avant, à la fin.
    threshold_pace: tuple[float, float] | None = None
    vma: tuple[float, float] | None = None
    resting_heart_rate: tuple[float, float] | None = None
    # Priorité du bloc suivant ; None si inconnue.
    next_focus: str | None = None
    next_effect: str | None = None


@dataclass(frozen=True, slots=True)
class BlockItem:
    key: str
    label: str
    trend: str
    text: str


@dataclass(frozen=True, slots=True)
class BlockReview:
    start: date
    end: date
    weeks: int
    show_on_today: bool
    headline: str
    summary: str
    items: tuple[BlockItem, ...]
    next_title: str
    next_text: str


def split_blocks(weeks: Sequence[PlanWeek]) -> list[Block]:
    """Découpe les semaines de programme (dans l'ordre) en blocs."""

    blocks: list[Block] = []
    current: list[PlanWeek] = []
    for week in weeks:
        if current and week.week_start - current[-1].week_start != timedelta(days=7):
            blocks.append(Block(tuple(current), closed=True))
            current = []
        current.append(week)
        if week.week_type in ("recovery", "taper") or len(current) >= MAX_BLOCK_WEEKS:
            blocks.append(Block(tuple(current), closed=True))
            current = []
    if current:
        blocks.append(Block(tuple(current), closed=False))
    return blocks


def last_closed_block(weeks: Sequence[PlanWeek], *, today: date) -> Block | None:
    """Dernier bloc fini, assez long pour être jugé."""

    return next(
        (
            block
            for block in reversed(split_blocks(weeks))
            if block.closed and block.end < today and len(block.weeks) >= MIN_REVIEW_WEEKS
        ),
        None,
    )


def build_block_review(facts: BlockFacts) -> BlockReview:
    block = facts.block
    share = facts.completed / facts.planned if facts.planned else 0.0
    items = _items(facts)
    complete = share >= MIN_DONE_SHARE
    headline = _headline(block.focus, items, complete=complete)
    next_title, next_text = _next(block.focus, facts, items, complete=complete)
    return BlockReview(
        start=block.start,
        end=block.end,
        weeks=len(block.weeks),
        show_on_today=block.end < facts.today <= block.end + timedelta(days=TODAY_DAYS),
        headline=headline,
        summary=_summary(facts),
        items=items,
        next_title=next_title,
        next_text=next_text,
    )


def _items(facts: BlockFacts) -> tuple[BlockItem, ...]:
    items = [
        _climb(facts.climb_change),
        _endurance(facts.drift),
        _threshold(facts.threshold_pace),
        _vma(facts.vma),
        _resting(facts.resting_heart_rate),
        _longest(facts),
    ]
    order = {BETTER: 0, WORSE: 1, STABLE: 2}
    focus = facts.block.focus
    return tuple(
        sorted(
            (item for item in items if item is not None),
            key=lambda item: (item.key != focus, order[item.trend]),
        )
    )


def _trend(gain: float, margin: float) -> str:
    return BETTER if gain >= margin else WORSE if gain <= -margin else STABLE


def _climb(change: float | None) -> BlockItem | None:
    if change is None:
        return None
    trend = _trend(change, CLIMB_MARGIN_PERCENT)
    return BlockItem(CLIMB, "Montée", trend, {
        BETTER: f"À cœur égal, tu montes {round(change)} % plus vite qu'avant.",
        WORSE: f"À cœur égal, tu montes {round(-change)} % moins vite qu'avant.",
        STABLE: "Tu montes au même rythme qu'avant, à cœur égal.",
    }[trend])


def _endurance(drift: tuple[float, float] | None) -> BlockItem | None:
    if drift is None:
        return None
    before, after = drift
    trend = _trend(before - after, DRIFT_MARGIN)
    figures = f"{_signed(after)} de dérive du cœur, contre {_signed(before)} avant"
    return BlockItem(ENDURANCE, "Endurance longue", trend, {
        BETTER: f"Ton cœur tient mieux en fin de sortie longue : {figures}.",
        WORSE: f"Ton cœur monte plus en fin de sortie longue : {figures}.",
        STABLE: f"Fin de sortie longue au même niveau : {figures}.",
    }[trend])


def _threshold(pace: tuple[float, float] | None) -> BlockItem | None:
    if pace is None:
        return None
    before, after = pace
    trend = _trend(before - after, THRESHOLD_MARGIN_SECONDS)
    figures = f"{_clock(after)} /km, contre {_clock(before)} avant"
    return BlockItem(THRESHOLD, "Seuil", trend, {
        BETTER: f"Ton allure au seuil est plus rapide : {figures}.",
        WORSE: f"Ton allure au seuil est plus lente : {figures}.",
        STABLE: f"Ton allure au seuil n'a pas bougé ({_clock(after)} /km).",
    }[trend])


def _vma(vma: tuple[float, float] | None) -> BlockItem | None:
    if vma is None:
        return None
    before, after = vma
    trend = _trend(after - before, VMA_MARGIN)
    figures = f"{_decimal(after)} km/h, contre {_decimal(before)} avant"
    return BlockItem(VMA, "VMA", trend, {
        BETTER: f"Ta VMA a monté : {figures}.",
        WORSE: f"Ta VMA est plus basse : {figures}.",
        STABLE: f"Ta VMA est la même ({_decimal(after)} km/h).",
    }[trend])


def _resting(rate: tuple[float, float] | None) -> BlockItem | None:
    if rate is None:
        return None
    before, after = rate
    trend = _trend(before - after, RESTING_MARGIN)
    if trend == STABLE:
        return None
    figures = f"{round(after)} bpm, contre {round(before)} avant"
    return BlockItem(
        "resting",
        "Cœur au repos",
        trend,
        f"Ton cœur bat plus lentement au repos : {figures}."
        if trend == BETTER
        else f"Ton cœur bat plus vite au repos ({figures}) : surveille ton sommeil et ta récupération.",
    )


def _longest(facts: BlockFacts) -> BlockItem | None:
    now, before = facts.longest_minutes, facts.previous_longest_minutes
    if not now or not before or now < before * 1.1:
        return None
    return BlockItem(
        "long_run",
        "Sortie longue",
        BETTER,
        f"Ta plus longue sortie passe de {_duration(before)} à {_duration(now)}.",
    )


def _headline(focus: str | None, items: tuple[BlockItem, ...], *, complete: bool) -> str:
    if not complete:
        return "Un bloc trop coupé pour être jugé."
    target = next((item for item in items if item.key == focus), None)
    if target is not None:
        name = FOCUS_LABELS[focus]
        if target.trend == BETTER:
            return f"Le travail paie : {name} progresse."
        if target.trend == WORSE:
            return f"Ta priorité, {name}, n'a pas encore répondu."
    better = [item for item in items if item.trend == BETTER]
    worse = [item for item in items if item.trend == WORSE]
    if better and not worse:
        return f"Un bloc utile : {_names(better)} en progrès."
    if better:
        return f"{_names(better)[0].upper()}{_names(better)[1:]} en progrès, {_names(worse)} en retrait."
    if worse:
        return f"Un bloc plus difficile : {_names(worse)} en retrait."
    if items:
        return "Un bloc solide : ton niveau est tenu."
    return "Un bloc fait, sans mesure assez fiable pour le juger."


def _summary(facts: BlockFacts) -> str:
    count = f"{facts.completed} séance{'s' if facts.completed > 1 else ''} sur {facts.planned}"
    text = f"{count}, {_duration(round(facts.minutes_per_week))} de course par semaine en moyenne"
    before = facts.previous_minutes_per_week
    if before and abs(facts.minutes_per_week / before - 1) >= 0.1:
        text += f" (contre {_duration(round(before))} les semaines d'avant)"
    text += "."
    if facts.races:
        text += f" Tu as aussi couru {' et '.join(facts.races)}."
    return text


def _next(
    focus: str | None, facts: BlockFacts, items: tuple[BlockItem, ...], *, complete: bool
) -> tuple[str, str]:
    wanted = facts.next_focus
    if wanted not in FOCUS_LABELS:
        if wanted == BALANCED:
            return (
                "Bloc suivant : équilibré",
                "Rien ne te freine nettement pour ta prochaine course : on continue à tout travailler.",
            )
        return ("Bloc suivant", "Le programme continue, semaine après semaine.")
    title = f"Bloc suivant : priorité à {FOCUS_LABELS[wanted]}"
    effect = facts.next_effect or ""
    target = next((item for item in items if item.key == wanted), None)
    if wanted != focus:
        lead = (
            f"On change de priorité : {FOCUS_LABELS[focus]} te limite moins."
            if focus in FOCUS_LABELS
            else "C'est ce qui te coûte le plus de temps pour ta prochaine course."
        )
    elif not complete:
        lead = "On garde la même priorité, le travail n'a pas pu se faire en entier."
    elif target is not None and target.trend == BETTER:
        lead = "On garde la même priorité : ça progresse, et c'est encore là que tu as le plus à gagner."
    else:
        lead = "On garde la même priorité : quelques semaines de plus sont souvent nécessaires."
    return (title, f"{lead} {effect}".strip())


def _names(items: list[BlockItem]) -> str:
    words = [
        {"resting": "ton cœur au repos", "long_run": "ta sortie longue"}.get(item.key)
        or FOCUS_LABELS[item.key]
        for item in items[:2]
    ]
    return " et ".join(words)


def _signed(value: float) -> str:
    rounded = round(value)
    return f"{'+' if rounded > 0 else '−' if rounded < 0 else ''}{abs(rounded)} %"


def _decimal(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def _clock(seconds: float) -> str:
    whole = round(seconds)
    return f"{whole // 60}:{whole % 60:02d}"


def _duration(minutes: int) -> str:
    if minutes < 60:
        return f"{minutes} min"
    return f"{minutes // 60} h {minutes % 60:02d}"
