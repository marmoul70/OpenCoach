"""Temps de course estimé d'après l'historique de l'athlète.

Les meilleurs efforts de l'année passée, sur un relief et une longueur
comparables, donnent le temps attendu sur la course. Les sorties tranquilles
ne tirent pas l'estimation vers le bas : seuls les trois efforts les plus
rapides, ramenés à la course, sont gardés. La VMA ne sert que tant que
l'historique est trop mince.

Repère : le kilomètre-effort (km + D+ / 100).

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median

HISTORY_DAYS = 365
# Assez d'efforts comparables pour se passer de la VMA.
ENOUGH_EFFORTS = 3
# Une sortie plus courte que la moitié de la course n'en dit pas assez long.
_MIN_LENGTH_SHARE = 0.5
_MIN_EFFORT_MINUTES = 40.0
_MIN_TRAIL_EFFORT_MINUTES = 75.0
# À partir de 10 m de D+ par kilomètre, la course se court comme un trail.
_TRAIL_GAIN_PER_KM = 10.0
_ROAD_MAX_GAIN_PER_KM = 15.0
# Au-delà, le GPS ou le dénivelé est faux.
_MAX_SPEED_KMH = 22.0
# Loi de Riegel vers une course plus longue : bornes calées sur de vrais
# trails de 3 à 12 h. Vers une course plus courte, on accélère peu.
_LONGER_EXPONENTS = (1.08, 1.25)
_SHORTER_EXPONENT = 1.06
# Forme du jour, terrain, météo : la fourchette n'est jamais plus étroite.
_DAY_MARGIN = 0.03
# Endurance actuelle : plus longue sortie des dix dernières semaines.
_ENDURANCE_DAYS = 70
_ENOUGH_ENDURANCE_SHARE = 0.55
_MAX_ENDURANCE_MARGIN = 0.15
# Vitesse des sorties longues : médiane des quatre derniers mois.
_LONG_RUN_DAYS = 120
_LONG_RUN_MINUTES = 75.0
_MIN_LONG_RUNS = 3

# Part de la VMA tenable en km-effort sur un trail de 4 à 8 h.
_VMA_RATIO_BY_EXPERIENCE = {
    "beginner": (0.44, 0.50),
    "intermediate": (0.48, 0.55),
    "advanced": (0.53, 0.60),
    "expert": (0.56, 0.63),
}
_DEFAULT_VMA_RATIO = _VMA_RATIO_BY_EXPERIENCE["intermediate"]
# Sur un format court, la part de VMA tenable est plus élevée : jusqu'à
# +35 % à 12 km-effort, sans changement à partir de 40 km-effort.
_SHORT_RACE_KM_EFFORT = 12.0
_LONG_RACE_KM_EFFORT = 40.0
_SHORT_RACE_BONUS = 0.35


@dataclass(frozen=True, slots=True)
class PastEffort:
    """Sortie ou course à pied déjà faite."""

    day: date
    distance_km: float
    elevation_gain_m: float
    moving_minutes: float
    name: str = ""
    provider: str = ""
    provider_activity_id: str = ""

    @property
    def km_effort(self) -> float:
        return self.distance_km + self.elevation_gain_m / 100

    @property
    def gain_per_km(self) -> float:
        return self.elevation_gain_m / self.distance_km

    @property
    def speed(self) -> float:
        """Kilomètres-effort par heure."""

        return self.km_effort / (self.moving_minutes / 60)


@dataclass(frozen=True, slots=True)
class RaceEstimate:
    low_minutes: float
    high_minutes: float
    # Efforts retenus, du plus parlant au moins parlant ; vide : VMA seule.
    efforts: tuple[PastEffort, ...] = ()
    uses_vma: bool = False
    # Sorties longues récentes trop courtes pour la course.
    endurance_to_build: bool = False

    @property
    def middle_minutes(self) -> float:
        return (self.low_minutes + self.high_minutes) / 2


def estimate_race(
    *,
    distance_km: float | None,
    elevation_gain_m: float | None,
    as_of: date,
    efforts: Sequence[PastEffort] = (),
    vma_kmh: float | None = None,
    experience: str | None = None,
) -> RaceEstimate | None:
    """Fourchette de temps telle qu'on peut la connaître à la date donnée."""

    if not distance_km or distance_km <= 0:
        return None
    gain = elevation_gain_m or 0.0
    km_effort = distance_km + gain / 100
    known = tuple(effort for effort in efforts if _usable(effort, as_of))
    vma = _vma_range(km_effort, vma_kmh, experience)
    best = _best_efforts(known, km_effort, gain / distance_km)
    if not best:
        return RaceEstimate(*vma, uses_vma=True) if vma is not None else None

    low = sum(_project(effort, km_effort, _LONGER_EXPONENTS[0]) for effort in best) / len(best)
    high = sum(_project(effort, km_effort, _LONGER_EXPONENTS[1]) for effort in best) / len(best)
    low, high = low * (1 - _DAY_MARGIN), high * (1 + _DAY_MARGIN)
    margin = _endurance_margin(known, as_of, (low + high) / 2)
    high *= 1 + margin

    uses_vma = len(best) < ENOUGH_EFFORTS and vma is not None
    if uses_vma:
        share = len(best) / ENOUGH_EFFORTS
        low = low * share + vma[0] * (1 - share)
        high = high * share + vma[1] * (1 - share)
    return RaceEstimate(
        low,
        high,
        efforts=best,
        uses_vma=uses_vma,
        endurance_to_build=margin > 0,
    )


def long_run_speed(efforts: Sequence[PastEffort], *, as_of: date) -> float | None:
    """Vitesse habituelle en sortie longue (km-effort/h), None si trop peu."""

    speeds = [
        effort.speed
        for effort in efforts
        if _usable(effort, as_of)
        and (as_of - effort.day).days <= _LONG_RUN_DAYS
        and effort.moving_minutes >= _LONG_RUN_MINUTES
    ]
    return median(speeds) if len(speeds) >= _MIN_LONG_RUNS else None


def _usable(effort: PastEffort, as_of: date) -> bool:
    return (
        as_of - timedelta(days=HISTORY_DAYS) <= effort.day <= as_of
        and effort.distance_km > 0
        and effort.moving_minutes > 0
        and effort.speed <= _MAX_SPEED_KMH
    )


def _best_efforts(
    efforts: tuple[PastEffort, ...],
    km_effort: float,
    gain_per_km: float,
) -> tuple[PastEffort, ...]:
    trail = gain_per_km >= _TRAIL_GAIN_PER_KM

    def comparable(effort: PastEffort) -> bool:
        if effort.km_effort < km_effort * _MIN_LENGTH_SHARE:
            return False
        if trail:
            return (
                effort.moving_minutes >= _MIN_TRAIL_EFFORT_MINUTES
                and effort.gain_per_km >= max(_TRAIL_GAIN_PER_KM, gain_per_km / 3)
            )
        return (
            effort.moving_minutes >= _MIN_EFFORT_MINUTES
            and effort.gain_per_km < _ROAD_MAX_GAIN_PER_KM
        )

    middle = sum(_LONGER_EXPONENTS) / 2
    return tuple(
        sorted(
            (effort for effort in efforts if comparable(effort)),
            key=lambda effort: _project(effort, km_effort, middle),
        )[:ENOUGH_EFFORTS]
    )


def _project(effort: PastEffort, km_effort: float, longer_exponent: float) -> float:
    """Minutes attendues sur la course si elle était courue comme cet effort."""

    ratio = km_effort / effort.km_effort
    return effort.moving_minutes * ratio ** (
        longer_exponent if ratio > 1 else _SHORTER_EXPONENT
    )


def _endurance_margin(
    efforts: tuple[PastEffort, ...],
    as_of: date,
    race_minutes: float,
) -> float:
    """Part ajoutée au haut de la fourchette tant que l'endurance se construit."""

    longest = max(
        (
            effort.moving_minutes
            for effort in efforts
            if (as_of - effort.day).days <= _ENDURANCE_DAYS
        ),
        default=0.0,
    )
    missing = 1 - longest / (race_minutes * _ENOUGH_ENDURANCE_SHARE)
    return _MAX_ENDURANCE_MARGIN * max(0.0, missing)


def _vma_range(
    km_effort: float,
    vma_kmh: float | None,
    experience: str | None,
) -> tuple[float, float] | None:
    if not vma_kmh:
        return None
    low, high = _VMA_RATIO_BY_EXPERIENCE.get(experience or "", _DEFAULT_VMA_RATIO)
    factor = _short_race_factor(km_effort)
    return (
        km_effort / (vma_kmh * high * factor) * 60,
        km_effort / (vma_kmh * low * factor) * 60,
    )


def _short_race_factor(km_effort: float) -> float:
    share = (_LONG_RACE_KM_EFFORT - km_effort) / (
        _LONG_RACE_KM_EFFORT - _SHORT_RACE_KM_EFFORT
    )
    return 1.0 + _SHORT_RACE_BONUS * min(1.0, max(0.0, share))
