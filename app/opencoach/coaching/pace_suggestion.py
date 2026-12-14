"""Proposition de VMA quand l'allure au seuil de la montre s'en éloigne.

Toutes les allures prescrites partent de la VMA du profil. COROS relève
chaque jour l'allure au seuil : si elle s'écarte de celle du programme
pendant trois semaines, toujours dans le même sens, OpenCoach propose la
VMA qui correspond. L'athlète valide : rien n'est modifié automatiquement.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median

from opencoach.planning.sessions.prescription.physiological import INTENSITY_POLICIES
from opencoach.planning.stimulus.training import TrainingStimulus

WINDOW_DAYS = 21
_MIN_SPAN_DAYS = 18
_MIN_READINGS = 10
_MAX_AGE_DAYS = 3
# Une allure de travail est donnée à ±5 s/km : en dessous, rien à changer.
_MIN_GAP_SECONDS = 5
# Au-delà, c'est une donnée fausse plutôt qu'une progression.
_MAX_CHANGE = 0.25

_PACES = (
    ("Endurance facile", TrainingStimulus.AEROBIC_EASY),
    ("Seuil 1", TrainingStimulus.AEROBIC_ENDURANCE),
    ("Seuil", TrainingStimulus.THRESHOLD),
    ("VMA", TrainingStimulus.VO2MAX),
)


@dataclass(frozen=True, slots=True)
class PaceChange:
    label: str
    current: int  # s/km, milieu de la cible
    proposed: int


@dataclass(frozen=True, slots=True)
class PaceSuggestion:
    current_vma_kmh: float
    proposed_vma_kmh: float
    faster: bool
    reason: str
    paces: tuple[PaceChange, ...]


def suggest_vma(
    *,
    readings: Iterable[tuple[date, float]],
    current_vma_kmh: float | None,
    today: date,
    vma_measured_at: date | None = None,
) -> PaceSuggestion | None:
    """``readings`` : (jour, allure au seuil en s/km) relevés par la montre."""

    if not current_vma_kmh or current_vma_kmh <= 0:
        return None
    since = today - timedelta(days=WINDOW_DAYS)
    if vma_measured_at is not None:
        # Une VMA mesurée ou validée depuis prime sur les relevés d'avant.
        since = max(since, vma_measured_at)
    recent = sorted(
        (day, float(pace)) for day, pace in readings if since < day <= today and pace
    )
    if (
        len(recent) < _MIN_READINGS
        or (recent[-1][0] - recent[0][0]).days < _MIN_SPAN_DAYS
        or (today - recent[-1][0]).days > _MAX_AGE_DAYS
    ):
        return None

    programme = _pace(current_vma_kmh, TrainingStimulus.THRESHOLD)
    gaps = [programme - pace for _, pace in recent]
    faster = all(gap >= _MIN_GAP_SECONDS for gap in gaps)
    if not faster and not all(gap <= -_MIN_GAP_SECONDS for gap in gaps):
        return None

    watch = median(pace for _, pace in recent)
    ratio = programme / watch
    if abs(ratio - 1) > _MAX_CHANGE:
        return None
    proposed = round(current_vma_kmh * ratio, 1)
    return PaceSuggestion(
        current_vma_kmh=current_vma_kmh,
        proposed_vma_kmh=proposed,
        faster=faster,
        reason=(
            f"Depuis trois semaines, ta montre estime ton allure au seuil autour de "
            f"{_clock(watch)}/km ; ton programme est calé sur {_clock(programme)}/km. "
            + (
                "Tu as progressé : tes allures peuvent suivre."
                if faster
                else "Des allures un peu plus lentes te feraient mieux travailler."
            )
        ),
        paces=tuple(
            PaceChange(
                label=label,
                current=round(_pace(current_vma_kmh, stimulus)),
                proposed=round(_pace(proposed, stimulus)),
            )
            for label, stimulus in _PACES
        ),
    )


def _pace(vma_kmh: float, stimulus: TrainingStimulus) -> float:
    policy = INTENSITY_POLICIES[stimulus]
    percent = policy.vma_center or (policy.vma_min + policy.vma_max) / 2
    return 3600 / (vma_kmh * percent / 100)


def _clock(seconds: float) -> str:
    whole = round(seconds)
    return f"{whole // 60}:{whole % 60:02d}"
