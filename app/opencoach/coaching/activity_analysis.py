"""Analyse du coach pour une sortie réalisée, et conseils pour la suite.

Règles Python déterministes, calculées à partir des flux de la sortie
(FC, allure, allure ajustée à la pente, cadence) et des zones FC du
profil. Fonctionne que la sortie soit associée ou non à une séance.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from opencoach.coaching.endurance import EnduranceOuting, compare_outing
from opencoach.coaching.training_effect import TrainingEffect, review_effect
from opencoach.models import ActivityDetail
from opencoach.models.activity_detail import normalize_stream_number
from opencoach.training.durability import measure_drift

RUNNING_SPORTS = frozenset({
    "Trail",
    "Course extérieure",
    "Course sur tapis",
    "Piste",
})
# Yoga, renforcement : la fréquence cardiaque ne dit rien du travail fait.
# Pas d'analyse plutôt qu'une « sortie d'endurance qui développe le moteur
# aérobie » pour une séance de yoga.
NO_HEART_RATE_ANALYSIS_SPORTS = frozenset({
    "Yoga",
    "Renforcement musculaire",
    "WeightTraining",
    "Musculation",
    "Pilates",
    "Stretching",
    "Étirements",
    # Modes cardio et hybride de la montre COROS : renfo ou circuit, jamais une sortie d'endurance.
    "Cardio en salle",
    "Cardio extérieur",
    "Entraînement hybride",
})
EASY_SESSION_TYPES = frozenset({
    "recovery",
    "aerobic_easy",
    "aerobic_endurance",
    "long_endurance",
})

MIN_MOVING_SPEED_MPS = 0.5
MAX_SAMPLE_GAP_SECONDS = 10
LONG_SESSION_SECONDS = 90 * 60
LOW_CADENCE_SPM = 165
HILLY_METERS_PER_KM = 15


@dataclass(frozen=True, slots=True)
class ActivityAnalysisInput:
    sport_type: str
    moving_time_seconds: int | None
    distance_m: float | None
    elevation_gain_m: float | None
    average_cadence: float | None
    detail: ActivityDetail | None
    heart_rate_zones: list[dict] = field(default_factory=list)
    session_type: str | None = None
    # Ressenti noté par l'athlète : 1 (très facile) à 5 (épuisé).
    feel_level: int | None = None
    feel_label: str | None = None
    climbs: list[dict] = field(default_factory=list)
    # Sorties longues d'avant, pour situer celle-ci.
    earlier_outings: tuple[EnduranceOuting, ...] = ()
    temperature_c: float | None = None
    # Sortie associée à une course : textes et conseils propres à la course.
    is_race: bool = False
    # Effet aérobie / anaérobie mesuré par la montre (COROS).
    training_effect: TrainingEffect | None = None


@dataclass(frozen=True, slots=True)
class ActivityAnalysis:
    summary: str
    observations: tuple[str, ...]
    advice: tuple[str, ...]
    metrics: dict[str, float | None]
    # Phrase sur la gestion de l'allure, déjà dite par le bilan d'une course.
    split_observation: str | None = None


def analyze_activity(data: ActivityAnalysisInput) -> ActivityAnalysis | None:
    """Analyse détaillée ; ``None`` sans donnée exploitable."""

    if data.sport_type in NO_HEART_RATE_ANALYSIS_SPORTS:
        return None
    running = data.sport_type in RUNNING_SPORTS
    zones = _zone_shares(data.heart_rate_zones)
    climbing = _meters_per_km(data.elevation_gain_m, data.distance_m)
    # En terrain vallonné, l'allure brute dépend du relief : sans allure
    # ajustée à la pente, la gestion de l'allure serait faussée.
    pace_reliable = running and (
        climbing is None
        or climbing < HILLY_METERS_PER_KM
        or (data.detail is not None and data.detail.streams.grade_adjusted_speed is not None)
    )
    drift = cardiac_drift_percent(data.detail, climbing) if running else None
    split = pace_split_percent(data.detail) if pace_reliable else None

    observations: list[str] = []
    advice: list[str] = []

    if zones:
        observations.append(
            _race_intensity_observation(zones) if data.is_race else _intensity_observation(zones)
        )
    if drift is not None:
        observations.append(_drift_observation(drift))
        comparison = compare_outing(
            drift_percent=drift,
            moving_seconds=data.moving_time_seconds,
            temperature_c=data.temperature_c,
            earlier=data.earlier_outings,
        )
        if comparison:
            observations.append(comparison)
    split_text = _split_observation(split, data.detail) if split is not None else None
    if split_text:
        observations.append(split_text)
    # En course vallonnée, la marche en montée fait baisser la moyenne.
    walked = data.is_race and climbing is not None and climbing >= HILLY_METERS_PER_KM
    if running and data.average_cadence and not walked:
        cadence_text = _cadence_observation(data.average_cadence)
        if cadence_text:
            observations.append(cadence_text)
    if running and climbing is not None and climbing >= HILLY_METERS_PER_KM:
        observations.append(
            f"Parcours vallonné : {round(climbing)} m de D+ par km, "
            "l'allure brute sous-estime l'effort réel."
        )

    climb_text = _climbs_observation(data.climbs)
    if climb_text:
        observations.append(climb_text)

    hard_share = zones.get("Z4", 0) + zones.get("Z5", 0)
    grey_share = zones.get("Z3", 0)
    easy_share = zones.get("Z1", 0) + zones.get("Z2", 0)
    feel = data.feel_level
    tired_on_easy = not data.is_race and feel is not None and feel >= 4 and bool(zones) and easy_share >= 70
    feel_text = _feel_observation(data, zones, tired_on_easy)
    if feel_text:
        observations.append(feel_text)

    effect_review = (
        review_effect(data.training_effect, data.session_type, meters_per_km=climbing)
        if data.training_effect is not None and not data.is_race
        else None
    )
    if effect_review is not None:
        observations.append(effect_review.text)

    if not observations:
        return None

    duration = data.moving_time_seconds or 0
    if effect_review is not None and effect_review.advice:
        advice.append(effect_review.advice)

    if hard_share >= 10:
        advice.append(
            "Séance exigeante : laisse 48 h avant la prochaine intensité, "
            "demain footing très facile ou repos."
        )
    if data.session_type in EASY_SESSION_TYPES and grey_share + hard_share >= 25:
        ceiling = _zone_ceiling(data.heart_rate_zones, "Z2")
        advice.append(
            "Séance prévue facile mais trop souvent au-dessus de la Z2"
            + (f" : la prochaine fois, reste sous {ceiling} bpm." if ceiling else ".")
        )
    if drift is not None and drift > 10:
        advice.append(
            "Dérive cardiaque marquée : bois régulièrement dès la première "
            "heure et pars un peu plus lentement sur les sorties longues."
        )
    if tired_on_easy:
        advice.append(
            "Ressenti difficile sur une sortie facile : allège les deux "
            "prochains jours, soigne ton sommeil et signale-le dans ton "
            "check-in si ça se répète."
        )
    elif feel == 5:
        advice.append(
            "Tu as fini épuisé : prévois une journée de repos ou de "
            "récupération active avant la prochaine séance."
        )
    if duration >= LONG_SESSION_SECONDS:
        advice.append(
            "Sortie longue : recharge en glucides et protéines dans l'heure "
            "qui suit, et dors bien cette nuit."
        )
    if running and data.average_cadence and data.average_cadence * _cadence_factor(data.average_cadence) < LOW_CADENCE_SPM:
        advice.append(
            "Ajoute quelques gammes (montées de genoux, foulées bondissantes) "
            "et pense à des pas plus courts pour gagner en cadence."
        )
    if data.is_race:
        advice = [
            "Course : suis les jours faciles donnés dans son bilan avant de "
            "reprendre l'intensité."
        ] + [text for text in advice if text.startswith("Dérive")]
    if not advice:
        advice.append(
            "Récupération normale : tu peux suivre le programme prévu."
        )

    return ActivityAnalysis(
        summary=(
            _race_summary(drift, split)
            if data.is_race
            else _summary(zones, drift, data, tired_on_easy)
        ),
        observations=tuple(observations),
        advice=tuple(advice),
        metrics={
            "cardiac_drift_percent": drift,
            "pace_split_percent": split,
            "elevation_per_km": round(climbing, 1) if climbing is not None else None,
            "easy_share_percent": round(zones.get("Z1", 0) + zones.get("Z2", 0), 1) if zones else None,
            "hard_share_percent": round(hard_share, 1) if zones else None,
            "feel_level": float(feel) if feel is not None else None,
        },
        split_observation=split_text,
    )


# ----------------------------------------------------------------------
# Calculs
# ----------------------------------------------------------------------


def _values(stream) -> list[float | None]:
    if stream is None:
        return []
    return [normalize_stream_number(value) for value in stream.data]


def _moving_samples(detail: ActivityDetail | None) -> list[tuple[float, float, float | None]]:
    """(durée, vitesse, FC) des points en mouvement, pauses exclues.

    La vitesse ajustée à la pente est préférée quand elle existe.
    """

    if detail is None:
        return []
    times = _values(detail.streams.time)
    speeds = _values(detail.streams.grade_adjusted_speed) or _values(detail.streams.velocity_smooth)
    heart_rates = _values(detail.streams.heartrate)
    if len(times) < 2 or len(speeds) != len(times):
        return []
    samples = []
    for index in range(len(times) - 1):
        start, end, speed = times[index], times[index + 1], speeds[index]
        if start is None or end is None or speed is None:
            continue
        gap = end - start
        if gap <= 0 or gap > MAX_SAMPLE_GAP_SECONDS or speed < MIN_MOVING_SPEED_MPS:
            continue
        heart_rate = heart_rates[index] if index < len(heart_rates) else None
        samples.append((gap, speed, heart_rate))
    return samples


def _halves(samples):
    total = sum(duration for duration, _, _ in samples)
    first, second, elapsed = [], [], 0.0
    for sample in samples:
        (first if elapsed < total / 2 else second).append(sample)
        elapsed += sample[0]
    return first, second


def _mean_speed(samples) -> float | None:
    duration = sum(item[0] for item in samples)
    if duration <= 0:
        return None
    return sum(item[0] * item[1] for item in samples) / duration


def _mean_heart_rate(samples) -> float | None:
    weighted = [(item[0], item[2]) for item in samples if item[2] is not None]
    duration = sum(item[0] for item in weighted)
    if duration <= 0:
        return None
    return sum(gap * heart_rate for gap, heart_rate in weighted) / duration


def cardiac_drift_percent(
    detail: ActivityDetail | None,
    climb_per_km: float | None = None,
) -> float | None:
    """Hausse de la FC à effort égal en 2e moitié (en %), si c'est fiable."""

    if detail is None:
        return None
    streams = detail.streams
    return measure_drift(
        time_s=_values(streams.time),
        heart_rate=_values(streams.heartrate),
        distance_m=_values(streams.distance),
        speed_mps=_values(streams.velocity_smooth),
        altitude_m=_values(streams.altitude),
        adjusted_speed_mps=_values(streams.grade_adjusted_speed),
        climb_per_km=climb_per_km,
    )


def pace_split_percent(detail: ActivityDetail | None) -> float | None:
    """Écart de vitesse 2e moitié / 1re moitié (en %, négatif = ralenti)."""

    samples = _moving_samples(detail)
    if sum(item[0] for item in samples) < 20 * 60:
        return None
    first, second = _halves(samples)
    first_speed, second_speed = _mean_speed(first), _mean_speed(second)
    if not first_speed or not second_speed:
        return None
    return round((second_speed / first_speed - 1) * 100, 1)


def _zone_shares(zones: list[dict]) -> dict[str, float]:
    return {
        zone["zone"]: float(zone["percent"])
        for zone in zones
        if isinstance(zone.get("percent"), (int, float))
    }


def _zone_ceiling(zones: list[dict], name: str) -> int | None:
    for zone in zones:
        if zone.get("zone") == name:
            return zone.get("max_bpm")
    return None


def _meters_per_km(elevation: float | None, distance: float | None) -> float | None:
    if not elevation or not distance or distance < 1000:
        return None
    return elevation / (distance / 1000)


def _cadence_factor(cadence: float) -> int:
    # Certaines sources donnent la cadence par jambe (≈ 85) : la doubler.
    return 2 if cadence < 120 else 1


# ----------------------------------------------------------------------
# Textes
# ----------------------------------------------------------------------


def _intensity_observation(zones: dict[str, float]) -> str:
    easy = zones.get("Z1", 0) + zones.get("Z2", 0)
    grey = zones.get("Z3", 0)
    hard = zones.get("Z4", 0) + zones.get("Z5", 0)
    if hard >= 10:
        return (
            f"Effort intense : {round(hard)} % du temps en Z4–Z5, au-dessus "
            "du seuil. C'est ce qui fait progresser la vitesse, mais ça se paie en récupération."
        )
    if grey >= 30:
        return (
            f"{round(grey)} % du temps en Z3 : ni vraiment facile ni vraiment "
            "intense. Trop de Z3 fatigue sans faire progresser autant que la Z2 ou le seuil."
        )
    if easy >= 80:
        return (
            f"Sortie en endurance : {round(easy)} % du temps en Z1–Z2. "
            "C'est la base qui développe ton moteur aérobie."
        )
    return (
        f"Effort varié : {round(easy)} % en Z1–Z2, {round(grey)} % en Z3, "
        f"{round(hard)} % en Z4–Z5."
    )


def _race_intensity_observation(zones: dict[str, float]) -> str:
    easy = zones.get("Z1", 0) + zones.get("Z2", 0)
    hard = zones.get("Z4", 0) + zones.get("Z5", 0)
    return (
        f"Intensité de ta course : {round(easy)} % du temps en Z1–Z2, "
        f"{round(zones.get('Z3', 0))} % en Z3, {round(hard)} % en Z4–Z5."
    )


def _drift_observation(drift: float) -> str:
    if drift <= -5:
        return (
            f"FC plus basse en deuxième moitié à allure égale ({_signed(drift)} %) : "
            "échauffement progressif ou fin de parcours plus roulante."
        )
    if drift < 5:
        return (
            f"Dérive cardiaque faible ({_signed(drift)} %) : ta FC est restée "
            "stable pour la même allure, bonne endurance sur cette durée."
        )
    if drift <= 10:
        return (
            f"Dérive cardiaque modérée ({_signed(drift)} %) : la FC a monté en "
            "fin de sortie à allure égale, la fatigue commence à se faire sentir."
        )
    return (
        f"Dérive cardiaque marquée ({_signed(drift)} %) : chaleur, hydratation "
        "ou départ trop rapide probables."
    )


def _split_observation(split: float, detail: ActivityDetail | None) -> str:
    adjusted = detail is not None and detail.streams.grade_adjusted_speed is not None
    basis = " (allure ajustée à la pente)" if adjusted else ""
    if split >= 2:
        return f"Deuxième moitié plus rapide de {round(split)} %{basis} : très bonne gestion de l'effort."
    if split <= -5:
        return f"Ralentissement de {round(-split)} % en deuxième moitié{basis} : départ sans doute trop rapide."
    return f"Allure régulière d'une moitié à l'autre{basis}."


def _cadence_observation(cadence: float) -> str | None:
    steps = round(cadence * _cadence_factor(cadence))
    if steps < LOW_CADENCE_SPM:
        return f"Cadence moyenne de {steps} pas/min : un peu basse, la foulée est sans doute trop longue."
    if steps >= 175:
        return f"Cadence moyenne de {steps} pas/min : foulée dynamique et économique."
    return None


def _climbs_observation(climbs: list[dict]) -> str | None:
    ups = [climb for climb in climbs if climb.get("kind") == "climb"]
    if not ups:
        return None
    longest = max(ups, key=lambda climb: climb.get("elevation_m") or 0)
    total = sum(climb.get("elevation_m") or 0 for climb in ups)
    count = "1 montée" if len(ups) == 1 else f"{len(ups)} montées"
    text = (
        f"{count} marquante{'s' if len(ups) > 1 else ''} ({total} m de D+), la plus "
        f"grosse : {longest['elevation_m']} m à {_decimal(longest['grade_percent'])} %"
    )
    speed = longest.get("vertical_speed_m_per_hour")
    if speed:
        text += f", grimpée à {speed} m/h"
    return text + "."


def _feel_observation(
    data: ActivityAnalysisInput,
    zones: dict[str, float],
    tired_on_easy: bool,
) -> str | None:
    feel = data.feel_level
    if feel is None:
        return None
    label = data.feel_label or ""
    hard = zones.get("Z4", 0) + zones.get("Z5", 0)
    if tired_on_easy:
        return (
            f"Tu as noté la sortie « {label} » alors que ta FC est restée en "
            "endurance : le corps fatigue plus que le cardio, signe de fatigue accumulée."
        )
    if feel <= 2 and hard >= 10:
        return f"{'Course' if data.is_race else 'Séance'} intense mais ressentie « {label} » : tu es en forme."
    if feel >= 4 and hard >= 10:
        return f"Ressenti « {label} », cohérent avec l'intensité de la {'course' if data.is_race else 'séance'}."
    if feel <= 2:
        return f"Ressenti « {label} » : bonnes sensations."
    return f"Ressenti « {label} » en fin de sortie."


def _decimal(value: float) -> str:
    return f"{value:.1f}".replace(".", ",").replace(",0", "")


def _summary(
    zones: dict[str, float],
    drift: float | None,
    data: ActivityAnalysisInput,
    tired_on_easy: bool = False,
) -> str:
    hard = zones.get("Z4", 0) + zones.get("Z5", 0)
    grey = zones.get("Z3", 0)
    if hard >= 10:
        verdict = "Séance intense"
    elif grey >= 30:
        verdict = "Sortie soutenue"
    elif zones:
        verdict = "Sortie d'endurance"
    else:
        verdict = "Sortie"
    if drift is not None and drift > 10:
        return f"{verdict}, avec une fin difficile."
    if tired_on_easy:
        return f"{verdict}, mais ressentie difficile."
    if data.session_type and data.session_type in EASY_SESSION_TYPES and hard + grey >= 25:
        return f"{verdict}, plus appuyée que prévu."
    return f"{verdict}, bien maîtrisée." if verdict != "Sortie" else "Sortie analysée."


def _race_summary(drift: float | None, split: float | None) -> str:
    if drift is not None and drift > 10:
        return "Course avec une fin difficile."
    if split is None:
        return "Course analysée."
    if split <= -5:
        return "Course avec un ralentissement en deuxième moitié."
    if split >= 2:
        return "Course bien gérée, finie plus vite que commencée."
    return "Course régulière du début à la fin."


def _signed(value: float) -> str:
    text = f"{value:+.1f}".replace(".", ",")
    return text
