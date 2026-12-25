"""S'habituer à la chaleur ou à l'altitude d'une course (règles pures, sans IA).

Chaleur : 5 à 14 jours d'exposition suffisent à la plupart des adaptations (volume de
plasma, sueur plus précoce, FC plus basse à effort égal ; Périard et al. 2015). On
propose donc des sorties faciles au chaud dans les deux semaines d'avant, jamais les
séances de qualité, et on arrête trois jours avant pour garder l'affûtage.

Altitude : une vraie adaptation demande 10 à 14 jours sur place. Sinon, mieux vaut
arriver la veille ou l'avant-veille (le mal des montagnes apparaît surtout entre 6 et
48 h) et régler l'effort au souffle et au cœur.

Rien n'est appliqué au programme : ce sont des conseils que l'athlète suit ou non.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

# Chaleur : maximale prévue (ou habituelle) au-delà de laquelle on s'y prépare.
HEAT_MIN_C = 24.0
HOT_C = 28.0
# Fenêtre d'adaptation : de J-14 à J-3, conseils montrés dès J-28.
HEAT_START_DAYS = 14
HEAT_STOP_DAYS = 3
SHOW_FROM_DAYS = 28
# Altitude : point le plus haut, ou part du parcours au-dessus de 1 500 m.
ALTITUDE_HIGH_M = 2000.0
ALTITUDE_VERY_HIGH_M = 2500.0
ALTITUDE_MID_M = 1500.0
ALTITUDE_MID_SHARE = 0.30


@dataclass(frozen=True, slots=True)
class Acclimatization:
    kind: str  # heat | altitude
    level: str  # warm | hot | high | very_high
    title: str
    summary: str
    status: str | None = None  # upcoming | active | late (chaleur seulement)
    start_on: date | None = None
    stop_on: date | None = None
    lines: tuple[str, ...] = field(default_factory=tuple)


def _day(value: date) -> str:
    months = (
        "janvier", "février", "mars", "avril", "mai", "juin",
        "juillet", "août", "septembre", "octobre", "novembre", "décembre",
    )
    return f"{value.day} {months[value.month - 1]}"


def heat_acclimatization(
    *,
    race_date: date,
    today: date,
    max_temperature_c: float | None,
    forecast: bool,
) -> Acclimatization | None:
    """Conseils chaleur si la course s'annonce chaude, ou None."""

    days_until = (race_date - today).days
    if max_temperature_c is None or max_temperature_c < HEAT_MIN_C or not 0 <= days_until <= SHOW_FROM_DAYS:
        return None
    hot = max_temperature_c >= HOT_C
    degrees = f"{round(max_temperature_c)}\u00a0°C"
    source = f"{degrees} prévus" if forecast else f"environ {degrees} d'habitude à cette période"
    start_on = race_date - timedelta(days=HEAT_START_DAYS)
    stop_on = race_date - timedelta(days=HEAT_STOP_DAYS)
    if days_until > HEAT_START_DAYS:
        status = "upcoming"
        timing = f"À commencer le {_day(start_on)}, jusqu'au {_day(stop_on)}."
    elif days_until > HEAT_STOP_DAYS + 1:
        status = "active"
        timing = f"C'est le moment : jusqu'au {_day(stop_on)}."
    else:
        status = "late"
        timing = "Trop tard pour t'y habituer : la course se joue sur la prudence."

    if status == "late":
        lines = (
            "Pars plus doucement que prévu : à la chaleur, le cœur monte plus vite à allure égale.",
            "Bois régulièrement dès le début, avec du sel, et arrose-toi la nuque et les avant-bras aux ravitos.",
            "Casquette claire, tenue légère, et cherche l'ombre quand le parcours le permet.",
            "Vertige, frissons, chair de poule ou maux de tête : ralentis franchement, marche et bois.",
        )
    else:
        lines = (
            "5 à 8 sorties faciles de 45 à 60 min aux heures chaudes, ou un peu plus couvert que d'habitude s'il fait frais.",
            "Les séances de qualité restent au frais (matin ou soir) : la chaleur sert à s'habituer, pas à forcer.",
            "Après une sortie facile, un bain chaud (40 °C, 20 à 30 min) aide aussi, si tu le supportes bien.",
            "Bois selon la soif avec un peu de sel, et pèse-toi avant et après : plus de 2 % perdus, c'est trop.",
            "Arrête-toi au moindre vertige, frisson ou mal de tête. Rien de tout ça les trois derniers jours.",
        )
    return Acclimatization(
        kind="heat",
        level="hot" if hot else "warm",
        title="S'habituer à la chaleur",
        summary=f"Course chaude ({source}). {timing}",
        status=status,
        start_on=start_on,
        stop_on=stop_on,
        lines=lines,
    )


def course_altitude(elevations: list[tuple[float, float]]) -> tuple[float, float] | None:
    """(point le plus haut, part de la distance au-dessus de 1 500 m) d'une trace (distance m, altitude m)."""

    points = [(distance, elevation) for distance, elevation in elevations if elevation is not None]
    if len(points) < 2:
        return None
    total = points[-1][0] - points[0][0]
    if total <= 0:
        return None
    above = sum(
        current[0] - previous[0]
        for previous, current in zip(points, points[1:])
        if (previous[1] + current[1]) / 2 >= ALTITUDE_MID_M
    )
    return max(elevation for _, elevation in points), above / total


def altitude_acclimatization(
    *,
    max_altitude_m: float | None,
    share_above_mid: float = 0.0,
) -> Acclimatization | None:
    """Conseils altitude si le parcours monte haut, ou None."""

    if max_altitude_m is None:
        return None
    if max_altitude_m < ALTITUDE_HIGH_M and share_above_mid < ALTITUDE_MID_SHARE:
        return None
    very_high = max_altitude_m >= ALTITUDE_VERY_HIGH_M
    top = f"{round(max_altitude_m):,}\u00a0m".replace(",", "\u202f")
    if share_above_mid >= ALTITUDE_MID_SHARE:
        share = round(share_above_mid * 100 / 5) * 5
        summary = f"Le parcours monte jusqu'à {top}, et {share}\u00a0% se court au-dessus de 1\u202f500\u00a0m."
    else:
        summary = f"Le parcours monte jusqu'à {top}."
    lines = [
        "Une vraie adaptation demande 10 à 14 jours sur place. Sinon, arrive la veille ou l'avant-veille : "
        "les effets pénibles viennent surtout après un ou deux jours.",
        "En haut, l'allure baisse de 5 à 10 % à effort égal : règle-toi au souffle et au cœur, pas à la montre.",
        "Bois plus que d'habitude, l'air y est sec, et mange un peu plus tôt dans la course.",
    ]
    if very_high:
        lines.append(
            "Au-dessus de 2 500 m, un mal de tête avec nausée ou une grande fatigue qui ne passent pas imposent de redescendre."
        )
    else:
        lines.append("Mal de tête ou nausée qui ne passent pas : ralentis et redescends si ça s'aggrave.")
    lines.append("Si tu peux, une ou deux sorties en montagne dans le mois d'avant rendent le jour J moins surprenant.")
    return Acclimatization(
        kind="altitude",
        level="very_high" if very_high else "high",
        title="Courir en altitude",
        summary=summary,
        lines=tuple(lines),
    )
