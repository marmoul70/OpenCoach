"""Bilan d'une course terminée ou abandonnée.

Temps réel comparé à l'objectif et à l'estimation d'avant course,
tronçon par tronçon quand un parcours GPX et les données de la montre
existent, gestion de l'allure (première et seconde moitié) et
récupération conseillée.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from bisect import bisect_left
from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.race_course import CourseSection, format_minutes


# Écart sous lequel un temps est jugé « dans l'objectif ».
_ON_TARGET_RATIO = 0.03
# Seconde moitié plus lente que prévu au-delà de ce ratio : départ trop rapide.
_FADE_RATIO = 0.10
# Une journée facile par tranche de 7 km-effort, de 2 à 21 jours.
_KM_EFFORT_PER_EASY_DAY = 7.0
_MIN_EASY_DAYS = 2
_MAX_EASY_DAYS = 21
# Arrêts (ravitaillements, pauses) affichés au-delà de 2 minutes.
_MIN_STOP_MINUTES = 2.0
# Arrêt à un ravito retenu à partir de 30 s ; total signalé à partir de 3 min.
_MIN_AID_STOP_MINUTES = 0.5
_AID_HIGHLIGHT_MINUTES = 3.0
_STOPPED_SPEED_MS = 0.3
# Un trou de plus de 2 min dans les relevés (montre en pause) n'est pas un arrêt mesuré.
_MAX_GAP_SECONDS = 120


@dataclass(frozen=True, slots=True)
class RaceDebriefInput:
    race_date: date
    priority: str
    target_minutes: int | None
    estimate_min_minutes: int | None
    estimate_max_minutes: int | None
    moving_minutes: float | None
    elapsed_minutes: float | None
    distance_km: float | None
    elevation_gain_m: float | None
    # Sections prévues (parcours GPX) et leur temps prévu.
    planned_sections: tuple[CourseSection, ...] = ()
    course_distance_km: float | None = None
    # Flux de la montre : distance (m) et temps écoulé (s).
    stream_distance_m: tuple[float, ...] = ()
    stream_time_s: tuple[float, ...] = ()
    # Jours déjà protégés par le plan après une course de préparation.
    planned_recovery_days: int | None = None
    # Ravitos du GPX : (nom, km sur le parcours).
    aid_stations: tuple[tuple[str, float], ...] = ()
    # Abandon (DNF) : pas d'objectif à juger, tronçons parcourus seulement.
    finished: bool = True


@dataclass(frozen=True, slots=True)
class SectionComparison:
    index: int
    kind: str
    start_km: float
    end_km: float
    planned_minutes: float
    actual_minutes: float
    delta_minutes: float


@dataclass(frozen=True, slots=True)
class PacingSummary:
    first_half_minutes: float
    second_half_minutes: float
    # Seconde moitié / première moitié.
    split_ratio: float
    planned_split_ratio: float | None


@dataclass(frozen=True, slots=True)
class RecoveryAdvice:
    easy_days: int
    intensity_from: date
    items: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class TerrainDelta:
    kind: str  # climb, descent, flat
    planned_minutes: float
    actual_minutes: float
    delta_minutes: float


@dataclass(frozen=True, slots=True)
class AidStop:
    name: str
    km: float
    minutes: float


@dataclass(frozen=True, slots=True)
class RaceDebrief:
    verdict: str | None  # ahead, on_target, behind
    headline: str
    race_minutes: float | None
    delta_target_minutes: float | None
    stop_minutes: float | None
    sections: tuple[SectionComparison, ...]
    pacing: PacingSummary | None
    highlights: tuple[str, ...]
    recovery: RecoveryAdvice | None
    terrain: tuple[TerrainDelta, ...] = ()
    aid_stops: tuple[AidStop, ...] = ()


def build_race_debrief(race: RaceDebriefInput) -> RaceDebrief:
    race_minutes = race.moving_minutes or race.elapsed_minutes
    stop_minutes = None
    if race.moving_minutes and race.elapsed_minutes:
        stops = race.elapsed_minutes - race.moving_minutes
        if stops >= _MIN_STOP_MINUTES:
            stop_minutes = round(stops, 1)

    reference = race.target_minutes
    delta = None
    verdict = None
    if race_minutes and reference and race.finished:
        delta = round(race_minutes - reference, 1)
        if abs(delta) <= reference * _ON_TARGET_RATIO:
            verdict = "on_target"
        elif delta < 0:
            verdict = "ahead"
        else:
            verdict = "behind"

    clock = _clock(race)
    sections = _compare_sections(race, clock) if clock else ()
    pacing = _pacing(race, clock) if clock and race.finished else None
    terrain = _terrain(sections)
    aid_stops = _aid_stops(race, clock) if clock else ()

    return RaceDebrief(
        verdict=verdict,
        headline=_headline(race, race_minutes, delta, verdict),
        race_minutes=None if race_minutes is None else round(race_minutes, 1),
        delta_target_minutes=delta,
        stop_minutes=stop_minutes,
        sections=sections,
        pacing=pacing,
        highlights=_highlights(race, sections, pacing, stop_minutes, aid_stops),
        recovery=_recovery(race, race_minutes),
        terrain=terrain,
        aid_stops=aid_stops,
    )


# --------------------------------------------------------------------------


def _headline(
    race: RaceDebriefInput,
    race_minutes: float | None,
    delta: float | None,
    verdict: str | None,
) -> str:
    if not race.finished:
        where = f" au km {race.distance_km:.1f}".replace(".", ",").replace(",0", "") if race.distance_km else ""
        after = f" après {format_minutes(race_minutes)}" if race_minutes else ""
        return f"Abandon{where}{after}."
    if not race_minutes:
        return (
            "Associe la sortie de la course ou saisis ton temps pour "
            "obtenir le bilan."
        )
    time = format_minutes(race_minutes)
    if verdict is not None and race.target_minutes and delta is not None:
        target = format_minutes(race.target_minutes)
        gap = format_minutes(abs(delta))
        if verdict == "on_target":
            return f"Objectif tenu : {time} pour {target} visées."
        if verdict == "ahead":
            return f"Objectif battu : {time} pour {target} visées ({gap} de mieux)."
        return f"{time} pour {target} visées : {gap} de plus que l'objectif."
    if race.estimate_min_minutes and race.estimate_max_minutes:
        low = format_minutes(race.estimate_min_minutes)
        high = format_minutes(race.estimate_max_minutes)
        if race_minutes < race.estimate_min_minutes:
            return f"{time} : plus rapide que l'estimation ({low} à {high})."
        if race_minutes > race.estimate_max_minutes:
            return f"{time} : plus lent que l'estimation ({low} à {high})."
        return f"{time} : dans l'estimation ({low} à {high})."
    return f"Course bouclée en {time}."


def _clock(race: RaceDebriefInput) -> list[tuple[float, float]] | None:
    """Couples (km, minutes) croissants issus de la montre."""

    pairs = [
        (distance / 1000, time / 60)
        for distance, time in zip(race.stream_distance_m, race.stream_time_s)
        if distance is not None and time is not None
    ]
    clean: list[tuple[float, float]] = []
    for km, minutes in pairs:
        if clean and (km < clean[-1][0] or minutes < clean[-1][1]):
            continue
        clean.append((km, minutes))
    if len(clean) < 10 or clean[-1][0] < 1:
        return None
    return clean


def _minutes_at(clock: list[tuple[float, float]], km: float) -> float:
    distances = [item[0] for item in clock]
    index = bisect_left(distances, km)
    if index <= 0:
        return clock[0][1]
    if index >= len(clock):
        return clock[-1][1]
    (km_a, minutes_a), (km_b, minutes_b) = clock[index - 1], clock[index]
    if km_b == km_a:
        return minutes_b
    return minutes_a + (minutes_b - minutes_a) * (km - km_a) / (km_b - km_a)


def _compare_sections(
    race: RaceDebriefInput,
    clock: list[tuple[float, float]],
) -> tuple[SectionComparison, ...]:
    if not race.planned_sections or not race.course_distance_km:
        return ()
    if any(section.minutes is None for section in race.planned_sections):
        return ()
    # La montre et le GPX ne mesurent jamais exactement la même distance.
    scale = clock[-1][0] / race.course_distance_km if race.finished else 1.0
    if not 0.85 <= scale <= 1.15:
        return ()

    comparisons: list[SectionComparison] = []
    for section in race.planned_sections:
        if not race.finished and section.end_km > clock[-1][0]:
            break
        start = _minutes_at(clock, section.start_km * scale)
        end = _minutes_at(clock, section.end_km * scale)
        actual = max(0.0, end - start)
        planned = float(section.minutes or 0.0)
        comparisons.append(
            SectionComparison(
                index=section.index,
                kind=section.kind,
                start_km=section.start_km,
                end_km=section.end_km,
                planned_minutes=round(planned, 1),
                actual_minutes=round(actual, 1),
                delta_minutes=round(actual - planned, 1),
            )
        )
    return tuple(comparisons)


def _pacing(
    race: RaceDebriefInput,
    clock: list[tuple[float, float]],
) -> PacingSummary | None:
    total_km = clock[-1][0]
    half = _minutes_at(clock, total_km / 2) - clock[0][1]
    second = clock[-1][1] - clock[0][1] - half
    if half <= 0 or second <= 0:
        return None

    planned_ratio = None
    if race.planned_sections and race.course_distance_km:
        middle = race.course_distance_km / 2
        planned_first = 0.0
        planned_total = 0.0
        for section in race.planned_sections:
            minutes = section.minutes or 0.0
            planned_total += minutes
            if section.end_km <= middle:
                planned_first += minutes
            elif section.start_km < middle and section.distance_km > 0:
                planned_first += minutes * (middle - section.start_km) / section.distance_km
        planned_second = planned_total - planned_first
        if planned_first > 0 and planned_second > 0:
            planned_ratio = round(planned_second / planned_first, 2)

    return PacingSummary(
        first_half_minutes=round(half, 1),
        second_half_minutes=round(second, 1),
        split_ratio=round(second / half, 2),
        planned_split_ratio=planned_ratio,
    )


def _highlights(
    race: RaceDebriefInput,
    sections: tuple[SectionComparison, ...],
    pacing: PacingSummary | None,
    stop_minutes: float | None,
    aid_stops: tuple[AidStop, ...] = (),
) -> tuple[str, ...]:
    items: list[str] = []

    if pacing is not None:
        expected = pacing.planned_split_ratio or 1.05
        if pacing.split_ratio > expected * (1 + _FADE_RATIO):
            items.append(
                f"Seconde moitié en {format_minutes(pacing.second_half_minutes)} "
                f"contre {format_minutes(pacing.first_half_minutes)} pour la "
                "première : le départ était sans doute trop rapide. "
                "À la prochaine, freine-toi la première heure."
            )
        elif pacing.split_ratio < expected * (1 - _FADE_RATIO / 2):
            items.append(
                "Seconde moitié plus rapide que prévu : course bien gérée, "
                "tu avais de la réserve. L'objectif suivant peut être plus "
                "ambitieux."
            )
        else:
            items.append(
                "Allure régulière entre les deux moitiés : bonne gestion "
                "de l'effort."
            )

    climbs = [item for item in sections if item.kind == "climb"]
    descents = [item for item in sections if item.kind == "descent"]
    if sections:
        worst = max(sections, key=lambda item: item.delta_minutes)
        best = min(sections, key=lambda item: item.delta_minutes)
        if worst.delta_minutes >= 3:
            items.append(
                f"Plus gros retard : {_section_name(worst)} "
                f"(+{format_minutes(worst.delta_minutes)} sur le prévu)."
            )
        if best.delta_minutes <= -3:
            items.append(
                f"Meilleur tronçon : {_section_name(best)} "
                f"({format_minutes(-best.delta_minutes)} d'avance)."
            )
    if climbs and descents:
        climb_delta = sum(item.delta_minutes for item in climbs)
        descent_delta = sum(item.delta_minutes for item in descents)
        climb_planned = sum(item.planned_minutes for item in climbs) or 1.0
        descent_planned = sum(item.planned_minutes for item in descents) or 1.0
        if climb_delta / climb_planned > 0.10 and climb_delta > descent_delta:
            items.append(
                "Le temps s'est surtout perdu en montée : travaille les "
                "côtes et la marche active dans le prochain bloc."
            )
        elif descent_delta / descent_planned > 0.10 and descent_delta > climb_delta:
            items.append(
                "Le temps s'est surtout perdu en descente : ajoute des "
                "descentes techniques et du renforcement excentrique."
            )

    aid_total = sum(stop.minutes for stop in aid_stops)
    if aid_total >= _AID_HIGHLIGHT_MINUTES:
        longest = max(aid_stops, key=lambda stop: stop.minutes)
        items.append(
            f"Arrêts aux ravitos : {format_minutes(aid_total)} au total, dont "
            f"{format_minutes(longest.minutes)} au plus long ({longest.name}). "
            "Prépare ce que tu prends avant d'arriver : c'est du temps gagné sans courir plus vite."
        )
    elif stop_minutes is not None:
        items.append(
            f"Arrêts : {format_minutes(stop_minutes)} au total "
            "(ravitaillements, pauses)."
        )
    return tuple(items)


def _terrain(sections: tuple[SectionComparison, ...]) -> tuple[TerrainDelta, ...]:
    """Écart au plan additionné par type de terrain (montées, descentes, plat)."""

    found: list[TerrainDelta] = []
    for kind in ("climb", "descent", "flat"):
        items = [item for item in sections if item.kind == kind]
        if not items:
            continue
        planned = round(sum(item.planned_minutes for item in items), 1)
        actual = round(sum(item.actual_minutes for item in items), 1)
        found.append(TerrainDelta(kind, planned, actual, round(actual - planned, 1)))
    return tuple(found)


def _aid_stops(race: RaceDebriefInput, clock: list[tuple[float, float]]) -> tuple[AidStop, ...]:
    """Temps à l'arrêt autour de chaque ravito, lu dans les données de la montre.

    Arrêté = moins de 0,3 m/s entre deux relevés ; compté entre 300 m avant et
    500 m après le ravito (la montre et le GPX ne tombent jamais pile au même endroit).
    """

    if not race.aid_stations or not race.course_distance_km:
        return ()
    scale = clock[-1][0] / race.course_distance_km if race.finished else 1.0
    if not 0.85 <= scale <= 1.15:
        return ()
    stopped: list[tuple[float, float]] = []  # (km, minutes arrêtées)
    samples = [
        (distance / 1000, time / 60)
        for distance, time in zip(race.stream_distance_m, race.stream_time_s)
        if distance is not None and time is not None
    ]
    for (km_a, minutes_a), (km_b, minutes_b) in zip(samples, samples[1:]):
        seconds = (minutes_b - minutes_a) * 60
        if seconds <= 0 or seconds > _MAX_GAP_SECONDS:
            continue
        if (km_b - km_a) * 1000 / seconds < _STOPPED_SPEED_MS:
            stopped.append((km_a, minutes_b - minutes_a))
    found: list[AidStop] = []
    for name, km in race.aid_stations:
        center = km * scale
        if not race.finished and center > clock[-1][0]:
            continue
        minutes = sum(value for at, value in stopped if center - 0.3 <= at <= center + 0.5)
        if minutes >= _MIN_AID_STOP_MINUTES:
            found.append(AidStop(name=name, km=round(km, 1), minutes=round(minutes, 1)))
    return tuple(found)


def _section_name(section: SectionComparison) -> str:
    label = {"climb": "montée", "descent": "descente"}.get(section.kind, "portion roulante")
    return (
        f"{label} du km {section.start_km:.1f} au km {section.end_km:.1f}"
    ).replace(".", ",")


def _recovery(
    race: RaceDebriefInput,
    race_minutes: float | None,
) -> RecoveryAdvice | None:
    if not race.distance_km:
        return None
    km_effort = race.distance_km + (race.elevation_gain_m or 0) / 100
    days = round(km_effort / _KM_EFFORT_PER_EASY_DAY)
    # Plus long que prévu : la course a coûté davantage.
    if race_minutes and race.target_minutes and race_minutes > race.target_minutes * 1.10:
        days += 1
    days = max(_MIN_EASY_DAYS, min(_MAX_EASY_DAYS, days))
    if race.planned_recovery_days:
        days = max(days, race.planned_recovery_days)

    intensity_from = race.race_date + timedelta(days=days + 1)
    items = [
        "J+1 et J+2 : repos, marche ou vélo très facile ; hydratation et "
        "repas riches en protéines.",
        f"Jusqu'au {'1er' if intensity_from.day == 1 else intensity_from.day} {_MONTHS[intensity_from.month - 1]} : "
        "footings courts et faciles uniquement, pas d'intensité.",
        "Reprends l'intensité seulement si les jambes sont légères, la "
        "VFC et la FC de repos dans ta norme.",
    ]
    if not race.finished:
        items.append(
            "Note ce qui t'a arrêté pendant que c'est frais : ça servira "
            "pour la prochaine."
        )
    elif race.priority == "training":
        items.append(
            "Course de préparation : le plan allège déjà les jours qui "
            "suivent avant de reprendre le bloc."
        )
    else:
        items.append(
            "Objectif bouclé : prévois une à deux semaines allégées avant "
            "de choisir le prochain objectif."
        )
    return RecoveryAdvice(
        easy_days=days,
        intensity_from=intensity_from,
        items=tuple(items),
    )


_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)
