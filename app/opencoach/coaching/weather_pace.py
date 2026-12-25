"""Allures de travail ajustées à la météo (règles pures, sans IA).

À la chaleur, tenir l'allure prévue coûte plus : le cœur monte plus vite à vitesse
égale et la séance devient plus dure que prévue. Au-delà de 18 °C, on compte environ
0,3 % d'allure par degré (ordre de grandeur des études sur la course en ambiance
chaude, plus fort sur les efforts longs) ; on ne le dit qu'à partir de 22 °C, quand
l'écart dépasse quelques secondes. Le vent fort rend l'allure trompeuse : on tient
l'effort. Rien n'est changé sur la montre : c'est un conseil.
"""

from __future__ import annotations

from dataclasses import dataclass

HEAT_FROM_C = 18.0
HEAT_SAY_FROM_C = 22.0
SLOWDOWN_PER_DEGREE = 0.003
STRONG_WIND_KMH = 25.0
COLD_C = 0.0


@dataclass(frozen=True, slots=True)
class PaceAdjustment:
    fastest_seconds_per_km: float
    slowest_seconds_per_km: float
    extra_seconds_per_km: int
    percent: float


def heat_slowdown(temperature_c: float) -> float:
    """Part d'allure perdue à cette température (0,03 = 3 %)."""

    return max(0.0, temperature_c - HEAT_FROM_C) * SLOWDOWN_PER_DEGREE


def adjust_for_heat(fastest: float, slowest: float, temperature_c: float) -> PaceAdjustment | None:
    """Fourchette d'allure (s/km) ralentie pour la chaleur, ou None s'il ne fait pas assez chaud."""

    if temperature_c < HEAT_SAY_FROM_C:
        return None
    factor = heat_slowdown(temperature_c)
    new_fastest, new_slowest = fastest * (1 + factor), slowest * (1 + factor)
    extra = round(new_fastest - fastest)
    if extra < 2:
        return None
    return PaceAdjustment(new_fastest, new_slowest, extra, round(factor * 100, 1))


def pace_text(seconds_per_km: float) -> str:
    total = int(round(seconds_per_km))
    return f"{total // 60}:{total % 60:02d}"


def weather_pace_message(
    *,
    fastest: float,
    slowest: float,
    min_temperature_c: float,
    max_temperature_c: float,
    max_wind_kmh: float | None,
) -> str | None:
    """Phrase « Ton allure du jour », ou None si la météo ne change rien."""

    parts: list[str] = []
    heat = adjust_for_heat(fastest, slowest, max_temperature_c)
    if heat is not None:
        planned = f"{pace_text(fastest)} à {pace_text(slowest)}/km"
        adjusted = f"{pace_text(heat.fastest_seconds_per_km)} à {pace_text(heat.slowest_seconds_per_km)}/km"
        text = (
            f"Jusqu'à {round(max_temperature_c)} °C annoncés : aux heures chaudes, vise {adjusted} "
            f"sur le travail au lieu de {planned} (+{heat.extra_seconds_per_km} s/km), c'est le même effort."
        )
        cool = adjust_for_heat(fastest, slowest, min_temperature_c)
        if cool is None:
            text += f" Ou cours au frais ({round(min_temperature_c)} °C au plus bas) aux allures prévues."
        parts.append(text)
    if max_wind_kmh is not None and max_wind_kmh >= STRONG_WIND_KMH:
        parts.append(
            f"Vent jusqu'à {round(max_wind_kmh)} km/h : face au vent, l'allure ne veut plus rien dire. "
            "Tiens l'effort (souffle, cœur) et ne cherche pas à rattraper dos au vent, ou choisis un parcours abrité."
        )
    if min_temperature_c <= COLD_C and heat is None:
        parts.append(
            "Grand froid : allonge l'échauffement, et laisse les premières répétitions un peu sous l'allure, le temps que les muscles chauffent."
        )
    return " ".join(parts) or None


# --- Allures validées par l'athlète -------------------------------------------

_WORK_PHASES_EXCLUDED = frozenset({"warmup", "cooldown", "recovery"})


def _scale_target(target: dict, factor: float) -> dict:
    """Allures × (1 + f), vitesses ÷ (1 + f) ; le % de VMA et la FC ne bougent pas."""

    if not isinstance(target, dict) or target.get("reference") != "vma_percent":
        return target
    scaled = dict(target)
    for key in ("pace_fastest_seconds_per_km", "pace_slowest_seconds_per_km"):
        if isinstance(scaled.get(key), (int, float)):
            scaled[key] = round(scaled[key] * (1 + factor), 2)
    for key in ("speed_min_kmh", "speed_max_kmh"):
        if isinstance(scaled.get(key), (int, float)):
            scaled[key] = round(scaled[key] / (1 + factor), 2)
    derived = scaled.get("derived")
    if isinstance(derived, dict):
        derived = dict(derived)
        pace = derived.get("pace_seconds_per_km")
        if isinstance(pace, dict):
            derived["pace_seconds_per_km"] = {
                name: round(value * (1 + factor), 2) if isinstance(value, (int, float)) else value
                for name, value in pace.items()
            }
        speed = derived.get("speed_kmh")
        if isinstance(speed, dict):
            derived["speed_kmh"] = {
                name: round(value / (1 + factor), 2) if isinstance(value, (int, float)) else value
                for name, value in speed.items()
            }
        scaled["derived"] = derived
    return scaled


def _scale_intensity(intensity, factor: float):
    if not isinstance(intensity, dict) or not isinstance(intensity.get("targets"), list):
        return intensity
    return {**intensity, "targets": [_scale_target(target, factor) for target in intensity["targets"]]}


def with_weather_paces(prescription: dict, *, percent: float, temperature_c: float) -> dict:
    """Prescription aux allures de travail ralenties pour la chaleur, l'originale gardée pour revenir.

    Seul le travail change : échauffement, récupérations et retour au calme restent tels quels.
    """

    original = prescription.get("weather_pace", {}).get("original") or {
        key: prescription.get(key) for key in ("intensity", "blocks")
    }
    factor = percent / 100
    updated = dict(prescription)
    updated["intensity"] = _scale_intensity(original.get("intensity"), factor)
    blocks = original.get("blocks")
    if isinstance(blocks, list):
        updated["blocks"] = [
            block if not isinstance(block, dict) or block.get("phase") in _WORK_PHASES_EXCLUDED
            else {**block, "intensity": _scale_intensity(block.get("intensity"), factor)}
            for block in blocks
        ]
    updated["weather_pace"] = {
        "decision": "accepted",
        "percent": percent,
        "temperature_c": round(temperature_c),
        "original": original,
    }
    return updated


def without_weather_paces(prescription: dict, *, temperature_c: float | None = None) -> dict:
    """Allures prévues remises (ou gardées) : la proposition est refusée."""

    updated = dict(prescription)
    original = (prescription.get("weather_pace") or {}).get("original")
    if isinstance(original, dict):
        for key, value in original.items():
            updated[key] = value
    updated["weather_pace"] = {
        "decision": "declined",
        "temperature_c": None if temperature_c is None else round(temperature_c),
    }
    return updated


# --- Rappel de la veille --------------------------------------------------------


def heat_window(hours: list[tuple[int, float]]) -> tuple[int, int, float] | None:
    """Heures chaudes de la journée (6 h–22 h) : (début, fin, maximale), ou None.

    `hours` = (heure, température). Fin = heure suivant la dernière heure chaude.
    """

    hot = [hour for hour, temperature in hours if 6 <= hour <= 21 and temperature >= HEAT_SAY_FROM_C]
    if not hot:
        return None
    peak = max(temperature for hour, temperature in hours if 6 <= hour <= 21)
    return min(hot), max(hot) + 1, peak


def reminder_heat_note(
    *,
    session_type: str,
    has_paces: bool,
    window: tuple[int, int, float] | None,
    pace_guided_types: frozenset[str],
) -> str | None:
    """Phrase ajoutée au rappel de la veille pour une séance d'allure par temps chaud."""

    if window is None or not has_paces or session_type not in pace_guided_types:
        return None
    start, end, peak = window
    return (
        f"Demain chaud : jusqu'à {round(peak)} °C, plus de {round(HEAT_SAY_FROM_C)} °C de {start} h à {end} h. "
        "Si tu cours à ces heures, pense à alléger la séance : ouvre-la pour prendre des allures adaptées à la chaleur."
    )
