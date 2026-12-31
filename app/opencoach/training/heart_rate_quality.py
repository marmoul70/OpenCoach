"""Fiabilité de la fréquence cardiaque d'une sortie (règles pures).

Le capteur au poignet décroche parfois : valeur figée, cadence lue à la place du cœur,
pics impossibles, longs trous, ou FC très basse alors qu'on court. Juger une séance sur
ces valeurs donne un faux verdict (« trop intense » sur un footing). Ici, on dit seulement
si la FC peut servir, et pourquoi pas ; le débrief juge alors à l'allure.

Chaque règle compte le temps en mouvement (vitesse ≥ 1,5 m/s quand elle est connue),
pour ne pas punir un arrêt au feu rouge ou une pause au ravito.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

Values = Sequence[float | None]

# En dessous, on ne juge rien : trop court pour qu'un défaut se voie.
MIN_MOVING_SECONDS = 10 * 60
_MOVING_SPEED_MPS = 1.5
# Écart maximal entre deux points pris en compte (au-delà : trou d'enregistrement).
_MAX_STEP_SECONDS = 30.0
# Beaucoup de montres n'enregistrent la FC que toutes les 4 à 5 s (enregistrement « intelligent ») :
# un point sans valeur reste couvert si la dernière mesure date de moins de 15 s.
_HOLD_SECONDS = 15.0

# Trous : moins de 70 % du temps en mouvement avec une FC.
MIN_COVERAGE = 0.70
# Valeur figée : exactement la même FC pendant 8 min d'affilée en courant (une vraie FC bouge
# toujours d'au moins 1 bpm, même sur tapis à allure constante).
FROZEN_SECONDS = 8 * 60
# Cadence lue comme FC : FC à 3 bpm de la cadence pendant 40 % du temps en mouvement.
CADENCE_LOCK_BPM = 3.0
CADENCE_LOCK_SHARE = 0.40
_MIN_RUN_CADENCE = 140.0
# Pics : saut de plus de 35 bpm en 5 s, plus de 6 fois.
SPIKE_BPM = 35.0
SPIKE_SECONDS = 5.0
MAX_SPIKES = 6
# Au-dessus de la FC max du profil + 8 bpm pendant plus de 60 s : impossible.
ABOVE_MAX_MARGIN = 8.0
ABOVE_MAX_SECONDS = 60.0
# FC sous 80 bpm en courant à plus de 2,5 m/s pendant plus de 3 min : capteur mal placé.
LOW_HEART_RATE = 80.0
LOW_HR_SPEED_MPS = 2.5
LOW_HR_SECONDS = 3 * 60


@dataclass(frozen=True)
class HeartRateQuality:
    reliable: bool
    # Phrase courte pour l'athlète, ``None`` si la FC est fiable.
    reason: str | None = None


RELIABLE = HeartRateQuality(True)


def assess_heart_rate_quality(
    times: Values | None,
    heart_rates: Values | None,
    *,
    speeds: Values | None = None,
    cadences: Values | None = None,
    max_heart_rate: float | None = None,
    on_foot: bool = True,
) -> HeartRateQuality:
    """Fiable par défaut : seul un défaut net rend la FC inutilisable."""

    if not times or not heart_rates:
        return RELIABLE
    count = min(len(times), len(heart_rates))
    moving_total = 0.0
    with_heart_rate = 0.0
    frozen_run = 0.0
    frozen_longest = 0.0
    frozen_value: float | None = None
    locked = 0.0
    cadence_known = 0.0
    above_max = 0.0
    low = 0.0
    spikes = 0
    previous: tuple[float, float] | None = None  # (temps, FC) du dernier point mesuré

    for index in range(1, count):
        start, end = _number(times[index - 1]), _number(times[index])
        if start is None or end is None:
            continue
        step = end - start
        if step <= 0 or step > _MAX_STEP_SECONDS:
            frozen_run, frozen_value = 0.0, None
            continue
        speed = _at(speeds, index)
        if speeds is not None and (speed is None or speed < _MOVING_SPEED_MPS):
            continue
        moving_total += step
        heart_rate = _number(heart_rates[index])
        if heart_rate is None or heart_rate <= 0:
            if previous is not None and end - previous[0] <= _HOLD_SECONDS:
                with_heart_rate += step
            else:
                frozen_run, frozen_value = 0.0, None
            continue
        with_heart_rate += step
        # Temps depuis la mesure d'avant (les trous courts entre deux mesures comptent pour la valeur figée).
        since = end - previous[0] if previous is not None and end - previous[0] <= _HOLD_SECONDS else step

        # Valeur figée.
        if frozen_value is not None and heart_rate == frozen_value:
            frozen_run += since
        else:
            frozen_run, frozen_value = 0.0, heart_rate
        frozen_longest = max(frozen_longest, frozen_run)

        # Cadence lue comme FC (pas par minute, ou par jambe doublée).
        cadence = _at(cadences, index)
        if cadence is not None and cadence > 0:
            steps_per_minute = cadence * 2 if cadence < 110 else cadence
            if steps_per_minute >= _MIN_RUN_CADENCE:
                cadence_known += since
                if abs(heart_rate - steps_per_minute) <= CADENCE_LOCK_BPM:
                    locked += since

        if max_heart_rate and heart_rate > max_heart_rate + ABOVE_MAX_MARGIN:
            above_max += since
        if on_foot and speed is not None and speed >= LOW_HR_SPEED_MPS and heart_rate < LOW_HEART_RATE:
            low += since

        if previous is not None and end - previous[0] <= SPIKE_SECONDS and abs(heart_rate - previous[1]) > SPIKE_BPM:
            spikes += 1
        previous = (end, heart_rate)

    if moving_total < MIN_MOVING_SECONDS:
        return RELIABLE
    if with_heart_rate / moving_total < MIN_COVERAGE:
        return HeartRateQuality(False, "la montre a perdu ton cœur pendant une bonne partie de la sortie")
    if cadence_known and locked / cadence_known >= CADENCE_LOCK_SHARE and locked >= MIN_MOVING_SECONDS / 2:
        return HeartRateQuality(False, "la montre a lu ta cadence à la place de ton cœur")
    if frozen_longest >= FROZEN_SECONDS:
        return HeartRateQuality(False, "ta FC est restée bloquée sur la même valeur plusieurs minutes")
    if above_max > ABOVE_MAX_SECONDS:
        return HeartRateQuality(False, "ta FC dépasse ta FC max pendant plus d'une minute")
    if low > LOW_HR_SECONDS:
        return HeartRateQuality(False, "ta FC est restée très basse alors que tu courais")
    if spikes > MAX_SPIKES:
        return HeartRateQuality(False, "ta FC fait des sauts impossibles d'une seconde à l'autre")
    return RELIABLE


def _number(value: object) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    return None


def _at(values: Values | None, index: int) -> float | None:
    if values is None or index >= len(values):
        return None
    return _number(values[index])


_ON_FOOT_WORDS = ("run", "course", "trail", "walk", "marche", "hike", "rando", "footing")


def is_on_foot(sport_type: str | None) -> bool:
    lowered = (sport_type or "").lower()
    return any(word in lowered for word in _ON_FOOT_WORDS)


def quality_of(activity: object | None, detail: object | None) -> HeartRateQuality:
    """Fiabilité de la FC d'une sortie (``Activity`` + ``ActivityDetail``), fiable sans flux."""

    streams = getattr(detail, "streams", None)
    if streams is None or streams.heartrate is None or streams.time is None:
        return RELIABLE
    return assess_heart_rate_quality(
        streams.time.data,
        streams.heartrate.data,
        speeds=streams.velocity_smooth.data if streams.velocity_smooth is not None else None,
        cadences=streams.cadence.data if streams.cadence is not None else None,
        max_heart_rate=getattr(activity, "athlete_max_heart_rate", None),
        on_foot=is_on_foot(getattr(activity, "sport_type", None)),
    )


def without_unreliable_heart_rate(activity, detail):
    """``(activité, détail, fiabilité)`` : FC moyenne, FC max et flux de FC retirés si la FC n'est pas fiable.

    Une FC absente est déjà gérée partout (le débrief juge alors à l'allure) : c'est plus sûr que
    d'apprendre à chaque calcul à se méfier d'une FC fausse.
    """

    from dataclasses import replace

    quality = quality_of(activity, detail)
    if quality.reliable:
        return activity, detail, quality
    if activity is not None:
        activity = replace(activity, average_heart_rate=None, max_heart_rate=None)
    if detail is not None:
        detail = replace(detail, streams=replace(detail.streams, heartrate=None))
    return activity, detail, quality
