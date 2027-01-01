"""Proposition de niveau ou de tolérance à la fatigue, d'après ce que l'athlète fait.

Comme pour la VMA et le seuil : le coach propose, l'athlète valide. Le niveau suit
le temps de course, la régularité et les séances rapides réellement faites ; la
tolérance suit la façon dont les semaines de charge ont été encaissées (ressenti,
VFC, FC de repos). Un cran à la fois, jamais juste après un changement.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from statistics import median

from opencoach.planning.athlete.level import (
    ADVANCED,
    BEGINNER,
    EXPERT,
    HARDENED,
    INTERMEDIATE,
    LEVEL_FLOOR_MINUTES,
    LEVELS,
    NORMAL,
    PRUDENT,
    TOLERANCES,
)

# Semaines lues pour le niveau (la régularité d'un expert se juge sur l'année).
HISTORY_WEEKS = 52
# Une semaine régulière : au moins deux jours de course.
REGULAR_RUN_DAYS = 2
# Après un changement, le coach attend d'avoir de nouvelles semaines à juger.
_SETTLING_WEEKS = 8
# Descendre d'un niveau : trois mois nettement sous son temps habituel.
_DOWN_WEEKS = 12
_DOWN_SHARE = 0.5

# Semaines de charge relues pour la tolérance.
TOLERANCE_WEEKS = 12
_ABSORBED_WEEKS_TO_RAISE = 6
_HARD_WEEKS_TO_LOWER = 3
_WEEKS_TO_JUDGE = 6
# Une semaine « encaissée » est une semaine faite pour de bon.
_DONE_SHARE = 0.85
_LOW_HRV_SHARE = 0.92
_HIGH_RESTING_HR = 4


@dataclass(frozen=True, slots=True)
class RunWeek:
    """Semaine terminée : ce qui a été couru."""

    week_start: date
    minutes: float
    run_days: int


@dataclass(frozen=True, slots=True)
class LoadingWeek:
    """Semaine de charge du programme et réponse du corps."""

    week_start: date
    done_share: float
    checkins: int
    # Jours notés 2 ou moins (énergie ou bien-être), ou malade.
    low_days: int
    mean_rating: float | None
    # VFC de la semaine rapportée à l'habitude, et écart de FC de repos (bpm).
    hrv_ratio: float | None = None
    resting_hr_delta: float | None = None

    @property
    def body_low(self) -> bool:
        return (self.hrv_ratio is not None and self.hrv_ratio <= _LOW_HRV_SHARE) or (
            self.resting_hr_delta is not None and self.resting_hr_delta >= _HIGH_RESTING_HR
        )

    @property
    def hard(self) -> bool:
        return self.low_days >= 2 or (self.low_days == 1 and self.body_low)

    @property
    def absorbed(self) -> bool:
        if self.done_share < _DONE_SHARE or self.low_days or self.body_low:
            return False
        rated = self.checkins >= 3 and self.mean_rating is not None and self.mean_rating >= 4
        measured = self.hrv_ratio is not None or self.resting_hr_delta is not None
        return rated or (measured and not self.checkins)


@dataclass(frozen=True, slots=True)
class LevelSuggestion:
    # « level » ou « tolerance ».
    kind: str
    current: str
    proposed: str
    raised: bool
    reason: str
    effects: tuple[str, ...]


# Pour monter : semaines relues, semaines régulières demandées, séances rapides faites sur 10 semaines.
_UP = {
    INTERMEDIATE: (6, ((6, 5),), 0),
    ADVANCED: (8, ((8, 7), (26, 20)), 6),
    EXPERT: (8, ((8, 7), (52, 42)), 8),
}

_LEVEL_EFFECTS = {
    BEGINNER: ("Une seule séance dure par semaine, le reste en endurance facile.",),
    INTERMEDIATE: ("Jusqu'à deux séances dures par semaine, quand ta préparation le demande.",),
    ADVANCED: ("Renfo de niveau moyen au minimum, tant que tu en fais régulièrement.",),
    EXPERT: ("Renfo de niveau avancé, tant que tu en fais régulièrement.",),
}
_RACE_EFFECT = "Le temps estimé de tes courses en tient compte quand tu as peu d'efforts comparables."

_TOLERANCE_EFFECTS = {
    PRUDENT: (
        "Une semaine allégée toutes les 3 semaines.",
        "Le coach s'alerte plus tôt quand la fatigue monte.",
    ),
    NORMAL: (
        "Une semaine allégée toutes les 3 à 4 semaines.",
        "Le coach s'alerte au moment habituel.",
    ),
    HARDENED: (
        "Une semaine allégée toutes les 4 semaines.",
        "Le coach laisse monter la fatigue un peu plus avant de s'alerter.",
    ),
}


def suggest_level(
    *,
    current: str,
    weeks: Sequence[RunWeek],
    hard_sessions: int,
    today: date,
    set_on: date | None = None,
) -> LevelSuggestion | None:
    """``weeks`` : semaines terminées, de la plus ancienne à la plus récente."""

    if current not in LEVELS or _settling(set_on, today, current):
        return None
    index = LEVELS.index(current)
    if index + 1 < len(LEVELS):
        proposed = LEVELS[index + 1]
        window, regularity, sessions = _UP[proposed]
        recent = weeks[-window:]
        if (
            len(recent) == window
            and median(week.minutes for week in recent) >= LEVEL_FLOOR_MINUTES[proposed]
            and hard_sessions >= sessions
            and all(_regular(weeks[-span:]) >= needed for span, needed in regularity)
        ):
            return _level(
                current,
                proposed,
                f"Depuis {window} semaines, tu cours environ {_hours(median(week.minutes for week in recent))} "
                "par semaine, régulièrement"
                + (" et tu tiens tes séances rapides." if sessions else "."),
            )
    if index > 0:
        recent = weeks[-_DOWN_WEEKS:]
        usual = median(week.minutes for week in recent) if recent else 0
        if len(recent) == _DOWN_WEEKS and usual < LEVEL_FLOOR_MINUTES[current] * _DOWN_SHARE:
            return _level(
                current,
                LEVELS[index - 1],
                f"Depuis trois mois, tu cours plutôt {_hours(usual)} par semaine. "
                "Un niveau plus bas te donnera une reprise mieux dosée, le temps de remonter."
                if usual
                else "Tu as peu couru depuis trois mois. Un niveau plus bas te donnera une reprise "
                "mieux dosée, le temps de remonter.",
            )
    return None


def suggest_tolerance(
    *,
    current: str,
    level: str,
    weeks: Sequence[LoadingWeek],
    set_on: date | None = None,
) -> LevelSuggestion | None:
    """``weeks`` : semaines de charge terminées, de la plus ancienne à la plus récente."""

    if current not in TOLERANCES:
        return None
    # Seules les semaines vécues avec ce réglage comptent.
    judged = [week for week in weeks if set_on is None or week.week_start >= set_on][-_WEEKS_TO_JUDGE:]
    index = TOLERANCES.index(current)
    hard = sum(week.hard for week in judged)
    if index > 0 and hard >= _HARD_WEEKS_TO_LOWER:
        return _tolerance(
            current,
            TOLERANCES[index - 1],
            f"Sur tes {len(judged)} dernières semaines de charge, {hard} ont été difficiles à encaisser : "
            "énergie ou bien-être bas plusieurs jours.",
        )
    if (
        index + 1 < len(TOLERANCES)
        # Un débutant progresse déjà vite : il reste au plus sur « Normal ».
        and not (TOLERANCES[index + 1] == HARDENED and level == BEGINNER)
        and len(judged) >= _ABSORBED_WEEKS_TO_RAISE
        and all(week.absorbed for week in judged)
    ):
        return _tolerance(
            current,
            TOLERANCES[index + 1],
            f"Tu as bien encaissé tes {len(judged)} dernières semaines de charge : séances faites, "
            "corps au rendez-vous. Tu peux enchaîner un peu plus avant de souffler.",
        )
    return None


def _settling(set_on: date | None, today: date, level: str) -> bool:
    # Un débutant est revu dès six semaines : sa limite de séances dures en dépend.
    weeks = 6 if level == BEGINNER else _SETTLING_WEEKS
    return set_on is not None and (today - set_on).days < weeks * 7


def _regular(weeks: Sequence[RunWeek]) -> int:
    return sum(week.run_days >= REGULAR_RUN_DAYS for week in weeks)


def _level(current: str, proposed: str, reason: str) -> LevelSuggestion:
    return LevelSuggestion(
        kind="level",
        current=current,
        proposed=proposed,
        raised=LEVELS.index(proposed) > LEVELS.index(current),
        reason=reason,
        effects=_LEVEL_EFFECTS[proposed] + (_RACE_EFFECT,),
    )


def _tolerance(current: str, proposed: str, reason: str) -> LevelSuggestion:
    return LevelSuggestion(
        kind="tolerance",
        current=current,
        proposed=proposed,
        raised=TOLERANCES.index(proposed) > TOLERANCES.index(current),
        reason=reason,
        effects=_TOLERANCE_EFFECTS[proposed],
    )


def _hours(minutes: float) -> str:
    # Au quart d'heure : une habitude, pas un chrono.
    rounded = max(15, round(minutes / 15) * 15)
    hours, rest = divmod(rounded, 60)
    if not hours:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
