"""Parcours d'une course importé depuis un fichier GPX.

Lecture de la trace et des points de passage, profil lissé, découpage
en tronçons (montées, descentes, portions roulantes), temps de passage
estimés et consignes par tronçon.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import math
import re
import xml.etree.ElementTree as ElementTree
from dataclasses import dataclass

from opencoach.training.climb_profile import ClimbProfile
from opencoach.training.pace_fade import second_half_slowdown


MAX_GPX_BYTES = 15 * 1024 * 1024

# Pas de rééchantillonnage de la trace stockée.
_STEP_M = 20.0
# Dénivelé minimal d'une montée ou d'une descente (hystérésis).
_SECTION_ELEVATION_M = 40.0
# Seuil de cumul du dénivelé, contre le bruit de l'altimètre.
_CLIMB_NOISE_M = 2.0
# Pente moyenne en dessous de laquelle un tronçon est « roulant ».
_FLAT_GRADE = 0.03
# Tronçons longs découpés pour garder des temps de passage utiles.
_MAX_SECTION_KM = 8.0
# Un point de passage plus loin que ça de la trace est ignoré.
_WAYPOINT_MAX_OFFSET_M = 300.0
# Ralentissement progressif sans mesure personnelle : dernier tronçon 10 % plus lent.
_FATIGUE = 0.10
# Une descente coûte aussi du temps : D- / 400 en km-effort.
_DESCENT_EFFORT_DIVISOR = 400.0

_DEFAULT_FLUIDS_ML = 600.0
_DEFAULT_CARBS_G = 65.0
_GEL_CARBS_G = 25.0


class GpxError(ValueError):
    """Fichier GPX illisible ou sans trace exploitable."""


@dataclass(frozen=True, slots=True)
class CoursePoint:
    latitude: float
    longitude: float
    distance_m: float
    elevation_m: float | None


@dataclass(frozen=True, slots=True)
class CourseWaypoint:
    name: str
    kind: str  # aid, start, finish, point
    distance_km: float
    latitude: float
    longitude: float


@dataclass(frozen=True, slots=True)
class Course:
    name: str | None
    points: tuple[CoursePoint, ...]
    waypoints: tuple[CourseWaypoint, ...]
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None


@dataclass(frozen=True, slots=True)
class CourseSection:
    index: int
    kind: str  # climb, descent, flat
    start_km: float
    end_km: float
    distance_km: float
    elevation_gain_m: float
    elevation_loss_m: float
    start_elevation_m: float | None
    end_elevation_m: float | None
    average_grade_percent: float | None
    minutes: float | None
    arrival_minutes: float | None
    advice: str


@dataclass(frozen=True, slots=True)
class WaypointPass:
    waypoint: CourseWaypoint
    arrival_minutes: float | None
    advice: str | None


@dataclass(frozen=True, slots=True)
class CoursePlan:
    total_minutes: float | None
    sections: tuple[CourseSection, ...]
    waypoints: tuple[WaypointPass, ...]
    # Sorties ayant servi à caler les montées et descentes (None : modèle général).
    personal_activity_count: int | None = None
    # Seconde moitié plus lente de x %, d'après les longues sorties de l'athlète.
    slowdown_percent: int | None = None
    slowdown_outing_count: int | None = None


@dataclass(frozen=True, slots=True)
class PaceContext:
    """Repères de l'athlète pour les consignes et le ravitaillement."""

    zone_two_max_bpm: int | None = None
    zone_three_max_bpm: int | None = None
    zone_four_max_bpm: int | None = None
    primary: bool = True
    fluids_per_hour: float | None = None
    carbohydrates_per_hour: float | None = None
    # Glucides du gel habituel de l'athlète (sinon 25 g).
    gel_carbs_g: float | None = None


# --------------------------------------------------------------------------
# Lecture du GPX
# --------------------------------------------------------------------------


def parse_gpx(data: bytes, *, step_m: float = _STEP_M) -> Course:
    """Lit un GPX (trace ou itinéraire) et en tire un parcours propre.

    ``step_m`` : écart entre deux points gardés (plus fin pour l'éditeur).
    """

    if not data:
        raise GpxError("Le fichier est vide.")
    if len(data) > MAX_GPX_BYTES:
        raise GpxError("Le fichier dépasse 15 Mo.")
    head = data[:4096].lower()
    # Pas de DTD ni d'entités : un GPX n'en a pas besoin.
    if b"<!doctype" in head or b"<!entity" in data.lower():
        raise GpxError("Fichier GPX refusé (DTD ou entités).")

    try:
        root = ElementTree.fromstring(data)
    except ElementTree.ParseError as exc:
        raise GpxError("Le fichier n'est pas un GPX valide.") from exc

    if _local(root.tag) != "gpx":
        raise GpxError("Le fichier n'est pas un GPX.")

    raw = _read_points(root, "trkpt") or _read_points(root, "rtept")
    if len(raw) < 2:
        raise GpxError("Le fichier ne contient pas de trace.")

    points = _resample(raw, step_m)
    if len(points) < 2 or points[-1].distance_m < 100:
        raise GpxError("La trace est trop courte.")

    gain, loss = _elevation_totals([point.elevation_m for point in points])
    waypoints = _read_waypoints(root, points)

    return Course(
        name=_course_name(root),
        points=tuple(points),
        waypoints=tuple(waypoints),
        distance_km=round(points[-1].distance_m / 1000, 2),
        elevation_gain_m=gain,
        elevation_loss_m=loss,
    )


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def _child_text(element: ElementTree.Element, name: str) -> str | None:
    for child in element:
        if _local(child.tag) == name and child.text:
            return child.text.strip()
    return None


def _float(value: str | None) -> float | None:
    if value is None:
        return None
    try:
        number = float(value)
    except ValueError:
        return None
    return number if math.isfinite(number) else None


def _coordinates(element: ElementTree.Element) -> tuple[float, float] | None:
    latitude = _float(element.get("lat"))
    longitude = _float(element.get("lon"))
    if (
        latitude is None
        or longitude is None
        or not -90 <= latitude <= 90
        or not -180 <= longitude <= 180
    ):
        return None
    return latitude, longitude


def _read_points(
    root: ElementTree.Element,
    tag: str,
) -> list[tuple[float, float, float | None]]:
    points: list[tuple[float, float, float | None]] = []
    for element in root.iter():
        if _local(element.tag) != tag:
            continue
        coordinates = _coordinates(element)
        if coordinates is None:
            continue
        elevation = _float(_child_text(element, "ele"))
        if elevation is not None and not -500 <= elevation <= 9000:
            elevation = None
        points.append((*coordinates, elevation))
    return points


def _course_name(root: ElementTree.Element) -> str | None:
    for element in root.iter():
        if _local(element.tag) in {"trk", "rte", "metadata"}:
            name = _child_text(element, "name")
            if name:
                return name[:200]
    return None


def haversine_m(
    latitude_a: float,
    longitude_a: float,
    latitude_b: float,
    longitude_b: float,
) -> float:
    radius = 6_371_000.0
    phi_a = math.radians(latitude_a)
    phi_b = math.radians(latitude_b)
    delta_phi = phi_b - phi_a
    delta_lambda = math.radians(longitude_b - longitude_a)
    value = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi_a) * math.cos(phi_b) * math.sin(delta_lambda / 2) ** 2
    )
    return 2 * radius * math.asin(min(1.0, math.sqrt(value)))


def _resample(
    raw: list[tuple[float, float, float | None]],
    step_m: float = _STEP_M,
) -> list[CoursePoint]:
    """Un point tous les 20 m environ, altitude lissée."""

    distances = [0.0]
    for previous, current in zip(raw, raw[1:]):
        distances.append(
            distances[-1] + haversine_m(previous[0], previous[1], current[0], current[1])
        )

    kept: list[int] = [0]
    for index in range(1, len(raw)):
        if distances[index] - distances[kept[-1]] >= step_m:
            kept.append(index)
    if kept[-1] != len(raw) - 1:
        kept.append(len(raw) - 1)

    elevations = _fill_elevations([raw[index][2] for index in kept])
    smoothed = _smooth(elevations)

    return [
        CoursePoint(
            latitude=round(raw[index][0], 6),
            longitude=round(raw[index][1], 6),
            distance_m=round(distances[index], 1),
            elevation_m=None if smoothed[position] is None else round(smoothed[position], 1),
        )
        for position, index in enumerate(kept)
    ]


def _fill_elevations(values: list[float | None]) -> list[float | None]:
    """Comble les trous d'altitude par la dernière valeur connue."""

    known = [value for value in values if value is not None]
    if len(known) < len(values) * 0.5:
        return [None] * len(values)
    filled: list[float | None] = []
    last = known[0]
    for value in values:
        if value is not None:
            last = value
        filled.append(last)
    return filled


def _smooth(values: list[float | None], radius: int = 2) -> list[float | None]:
    if not values or values[0] is None:
        return values
    numbers = [float(value) for value in values]  # type: ignore[arg-type]
    smoothed: list[float | None] = []
    for index in range(len(numbers)):
        window = numbers[max(0, index - radius): index + radius + 1]
        smoothed.append(sum(window) / len(window))
    return smoothed


def measure_track(
    raw: list[tuple[float, float, float | None]],
) -> tuple[float, float | None, float | None]:
    """Distance (km), D+ et D- d'une trace, calculés comme pour une course."""

    points = _resample(raw)
    gain, loss = _elevation_totals([point.elevation_m for point in points])
    return round(points[-1].distance_m / 1000, 2), gain, loss


def _elevation_totals(
    values: list[float | None],
) -> tuple[float | None, float | None]:
    if not values or values[0] is None:
        return None, None
    gain = loss = 0.0
    reference = float(values[0])  # type: ignore[arg-type]
    for value in values[1:]:
        if value is None:
            continue
        delta = value - reference
        if delta >= _CLIMB_NOISE_M:
            gain += delta
            reference = value
        elif delta <= -_CLIMB_NOISE_M:
            loss -= delta
            reference = value
    return round(gain), round(loss)


_AID_PATTERN = re.compile(
    r"ravito|ravitaillement|\bravi\b|aid|water|eau|food|refresh|buvette|"
    r"\bpc\b|point de contr|checkpoint|\bcp\s*\d|base vie",
    re.IGNORECASE,
)
_START_PATTERN = re.compile(r"d[ée]part|start", re.IGNORECASE)
_FINISH_PATTERN = re.compile(r"arriv[ée]e|finish|\bend\b", re.IGNORECASE)


def waypoint_kind(name: str, symbol: str | None = None) -> str:
    text = f"{name} {symbol or ''}"
    if _AID_PATTERN.search(text):
        return "aid"
    if _START_PATTERN.search(text):
        return "start"
    if _FINISH_PATTERN.search(text):
        return "finish"
    return "point"


def _read_waypoints(
    root: ElementTree.Element,
    points: list[CoursePoint],
) -> list[CourseWaypoint]:
    waypoints: list[CourseWaypoint] = []
    for element in root.iter():
        if _local(element.tag) != "wpt":
            continue
        coordinates = _coordinates(element)
        if coordinates is None:
            continue
        name = (_child_text(element, "name") or "Point de passage")[:120]
        kind = waypoint_kind(
            name,
            _child_text(element, "sym") or _child_text(element, "type"),
        )
        nearest = _nearest_point(points, *coordinates, kind=kind)
        if nearest is None:
            continue
        point, offset = nearest
        if offset > _WAYPOINT_MAX_OFFSET_M:
            continue
        waypoints.append(
            CourseWaypoint(
                name=name,
                kind=kind,
                distance_km=round(point.distance_m / 1000, 2),
                latitude=coordinates[0],
                longitude=coordinates[1],
            )
        )
    waypoints.sort(key=lambda item: item.distance_km)
    return waypoints


# Sur une boucle, départ et arrivée sont au même endroit : l'arrivée
# prend le dernier passage à moins de 100 m, le départ le premier.
_LOOP_TOLERANCE_M = 100.0


def _nearest_point(
    points: list[CoursePoint],
    latitude: float,
    longitude: float,
    *,
    kind: str = "point",
) -> tuple[CoursePoint, float] | None:
    if not points:
        return None
    scale = math.cos(math.radians(latitude))
    best = min(
        points,
        key=lambda point: (point.latitude - latitude) ** 2
        + ((point.longitude - longitude) * scale) ** 2,
    )
    best_offset = haversine_m(best.latitude, best.longitude, latitude, longitude)
    if kind in {"start", "finish"}:
        limit = best_offset + _LOOP_TOLERANCE_M
        close = [
            point
            for point in points
            if haversine_m(point.latitude, point.longitude, latitude, longitude) <= limit
        ]
        if close:
            best = close[-1] if kind == "finish" else close[0]
            best_offset = haversine_m(best.latitude, best.longitude, latitude, longitude)
    return best, best_offset


# --------------------------------------------------------------------------
# Découpage et temps de passage
# --------------------------------------------------------------------------


def build_course_plan(
    points: list[CoursePoint] | tuple[CoursePoint, ...],
    waypoints: list[CourseWaypoint] | tuple[CourseWaypoint, ...],
    *,
    total_minutes: float | None,
    context: PaceContext | None = None,
    climb_profile: ClimbProfile | None = None,
) -> CoursePlan:
    """Tronçons, temps de passage et consignes pour un temps visé.

    Avec ``climb_profile``, le poids de chaque tronçon suit l'allure
    réelle de l'athlète selon la pente ; sinon le modèle général.
    """

    context = context or PaceContext()
    points = list(points)
    bounds = _section_bounds(points)
    raw_sections = [
        _measure(points, start, end) for start, end in bounds
    ]

    if climb_profile is not None:
        efforts = [
            _personal_effort(points, start, end, climb_profile)
            for start, end in bounds
        ]
    else:
        efforts = [
            section["distance_km"]
            + section["gain"] / 100
            + section["loss"] / _DESCENT_EFFORT_DIVISOR
            for section in raw_sections
        ]
    total_distance = points[-1].distance_m / 1000 if points else 0.0
    measured = climb_profile.fade if climb_profile is not None else None
    personal_fade = measured.at(total_minutes) if measured and total_minutes else None
    fade = _FATIGUE if personal_fade is None else personal_fade
    weights = []
    for section, effort in zip(raw_sections, efforts):
        middle = (section["start_km"] + section["end_km"]) / 2
        progress = middle / total_distance if total_distance else 0.0
        weights.append(effort * (1 + fade * progress))
    weight_sum = sum(weights)

    sections: list[CourseSection] = []
    elapsed = 0.0
    for index, (section, weight) in enumerate(zip(raw_sections, weights)):
        minutes = (
            total_minutes * weight / weight_sum
            if total_minutes and weight_sum > 0
            else None
        )
        if minutes is not None:
            elapsed += minutes
        sections.append(
            CourseSection(
                index=index + 1,
                kind=section["kind"],
                start_km=round(section["start_km"], 2),
                end_km=round(section["end_km"], 2),
                distance_km=round(section["distance_km"], 2),
                elevation_gain_m=round(section["gain"]),
                elevation_loss_m=round(section["loss"]),
                start_elevation_m=section["start_elevation"],
                end_elevation_m=section["end_elevation"],
                average_grade_percent=section["grade"],
                minutes=None if minutes is None else round(minutes, 1),
                arrival_minutes=None if minutes is None else round(elapsed, 1),
                advice=section_advice(section["kind"], section["grade"], context),
            )
        )

    passes = _waypoint_passes(sections, list(waypoints), context)
    return CoursePlan(
        total_minutes=total_minutes,
        sections=tuple(sections),
        waypoints=tuple(passes),
        personal_activity_count=(
            climb_profile.activity_count if climb_profile is not None else None
        ),
        slowdown_percent=(
            None if personal_fade is None else round(second_half_slowdown(personal_fade) * 100)
        ),
        slowdown_outing_count=None if personal_fade is None else measured.outing_count,
    )


# Longueur des pas pour appliquer le profil personnel.
_PERSONAL_STEP_M = 100.0


def _personal_effort(
    points: list[CoursePoint],
    start: int,
    end: int,
    profile: ClimbProfile,
) -> float:
    """Effort d'un tronçon en km à plat, pas de 100 m selon la pente."""

    effort = 0.0
    anchor = start
    for index in range(start + 1, end + 1):
        length = points[index].distance_m - points[anchor].distance_m
        if length < _PERSONAL_STEP_M and index < end:
            continue
        if length <= 0:
            continue
        first = points[anchor].elevation_m
        last = points[index].elevation_m
        grade = 0.0 if first is None or last is None else (last - first) / length
        effort += length / 1000 * profile.factor(grade)
        anchor = index
    return effort


def _section_bounds(points: list[CoursePoint]) -> list[tuple[int, int]]:
    if len(points) < 2:
        return []
    elevations = [point.elevation_m for point in points]
    if any(value is None for value in elevations):
        pivots = [0, len(points) - 1]
    else:
        pivots = _pivots([float(value) for value in elevations])  # type: ignore[arg-type]

    bounds: list[tuple[int, int]] = []
    for start, end in zip(pivots, pivots[1:]):
        bounds.extend(_split_flats(points, start, end))
    # Portions roulantes consécutives fusionnées.
    merged: list[tuple[int, int]] = []
    for start, end in bounds:
        if (
            merged
            and _kind(points, *merged[-1]) == "flat"
            and _kind(points, start, end) == "flat"
        ):
            merged[-1] = (merged[-1][0], end)
        else:
            merged.append((start, end))

    # Tronçons trop longs coupés en parts égales.
    result: list[tuple[int, int]] = []
    for start, end in merged:
        length_km = (points[end].distance_m - points[start].distance_m) / 1000
        parts = max(1, math.ceil(length_km / _MAX_SECTION_KM))
        if parts == 1:
            result.append((start, end))
            continue
        step = (points[end].distance_m - points[start].distance_m) / parts
        cuts = [start]
        for part in range(1, parts):
            target = points[start].distance_m + step * part
            cut = min(
                range(cuts[-1] + 1, end),
                key=lambda index: abs(points[index].distance_m - target),
                default=None,
            )
            if cut is not None and cut > cuts[-1]:
                cuts.append(cut)
        cuts.append(end)
        result.extend(zip(cuts, cuts[1:]))
    return result


# Taille des cases de pente et longueur minimale d'une portion roulante
# isolée au sein d'une montée ou d'une descente.
_GRADE_BIN_M = 200.0
_MIN_FLAT_M = 800.0
_MIN_SECTION_RISE_M = 20.0


def _split_flats(
    points: list[CoursePoint],
    start: int,
    end: int,
) -> list[tuple[int, int]]:
    """Isole les portions roulantes (≥ 800 m) d'une montée ou descente."""

    if any(point.elevation_m is None for point in points[start: end + 1]):
        return [(start, end)]

    cuts = [start]
    for index in range(start + 1, end + 1):
        if points[index].distance_m - points[cuts[-1]].distance_m >= _GRADE_BIN_M:
            cuts.append(index)
    if cuts[-1] != end:
        if len(cuts) > 1:
            cuts[-1] = end
        else:
            cuts.append(end)
    if len(cuts) < 3:
        return [(start, end)]

    runs: list[list] = []  # [flat, start, end]
    for first, last in zip(cuts, cuts[1:]):
        grade = _grade(points, first, last)
        flat = grade is None or abs(grade) < _FLAT_GRADE
        if runs and runs[-1][0] == flat:
            runs[-1][2] = last
        else:
            runs.append([flat, first, last])

    # Une petite bosse (moins de 20 m) reste dans la portion roulante.
    for run in runs:
        first = points[run[1]].elevation_m or 0.0
        last = points[run[2]].elevation_m or 0.0
        if not run[0] and abs(last - first) < _MIN_SECTION_RISE_M:
            run[0] = True
    runs = _merge_runs(runs)

    # Une portion roulante trop courte reste dans la montée/descente.
    for run in runs:
        if run[0] and points[run[2]].distance_m - points[run[1]].distance_m < _MIN_FLAT_M:
            run[0] = False
    return [(run[1], run[2]) for run in _merge_runs(runs)]


def _merge_runs(runs: list[list]) -> list[list]:
    merged: list[list] = []
    for run in runs:
        if merged and merged[-1][0] == run[0]:
            merged[-1][2] = run[2]
        else:
            merged.append(list(run))
    return merged


def _pivots(elevations: list[float]) -> list[int]:
    """Sommets et creux séparés d'au moins 40 m de dénivelé."""

    pivots = [0]
    trend = 0
    extreme = 0
    low = high = 0
    for index in range(1, len(elevations)):
        value = elevations[index]
        if trend == 0:
            if value > elevations[high]:
                high = index
            if value < elevations[low]:
                low = index
            if elevations[high] - elevations[low] >= _SECTION_ELEVATION_M:
                if high > low:
                    trend, extreme = 1, high
                    if low > 0:
                        pivots.append(low)
                else:
                    trend, extreme = -1, low
                    if high > 0:
                        pivots.append(high)
        elif trend == 1:
            if value >= elevations[extreme]:
                extreme = index
            elif elevations[extreme] - value >= _SECTION_ELEVATION_M:
                pivots.append(extreme)
                trend, extreme = -1, index
        else:
            if value <= elevations[extreme]:
                extreme = index
            elif value - elevations[extreme] >= _SECTION_ELEVATION_M:
                pivots.append(extreme)
                trend, extreme = 1, index
    last = len(elevations) - 1
    if trend != 0 and extreme not in pivots and extreme != last:
        # Dernière montée ou descente, puis portion finale.
        pivots.append(extreme)
    if pivots[-1] != last:
        pivots.append(last)
    return sorted(set(pivots))


def _grade(points: list[CoursePoint], start: int, end: int) -> float | None:
    distance = points[end].distance_m - points[start].distance_m
    first = points[start].elevation_m
    last = points[end].elevation_m
    if distance <= 0 or first is None or last is None:
        return None
    return (last - first) / distance


def _kind(points: list[CoursePoint], start: int, end: int) -> str:
    grade = _grade(points, start, end)
    if grade is None or abs(grade) < _FLAT_GRADE:
        return "flat"
    return "climb" if grade > 0 else "descent"


def _measure(points: list[CoursePoint], start: int, end: int) -> dict:
    gain, loss = _elevation_totals(
        [point.elevation_m for point in points[start: end + 1]]
    )
    grade = _grade(points, start, end)
    return {
        "kind": _kind(points, start, end),
        "start_km": points[start].distance_m / 1000,
        "end_km": points[end].distance_m / 1000,
        "distance_km": (points[end].distance_m - points[start].distance_m) / 1000,
        "gain": gain or 0.0,
        "loss": loss or 0.0,
        "start_elevation": None if points[start].elevation_m is None else round(points[start].elevation_m),
        "end_elevation": None if points[end].elevation_m is None else round(points[end].elevation_m),
        "grade": None if grade is None else round(grade * 100, 1),
    }


def section_advice(kind: str, grade_percent: float | None, context: PaceContext) -> str:
    grade = abs(grade_percent or 0.0)
    climb_cap = (
        context.zone_four_max_bpm
        if context.primary and context.zone_four_max_bpm
        else context.zone_three_max_bpm
    )
    if kind == "climb":
        cap = f", FC sous {climb_cap} bpm" if climb_cap else ""
        if grade >= 15:
            return f"Montée raide : marche active, pas courts, bâtons si autorisés{cap}."
        if grade >= 8:
            return f"Alterne course lente et marche selon la pente{cap}."
        return f"Course en petites foulées, respiration contrôlée{cap}."
    if kind == "descent":
        if grade >= 15:
            return "Descente raide : pas courts, regard loin devant, ne cherche pas à gagner du temps."
        if grade >= 8:
            return "Descente relâchée, pas rapides, épaules basses."
        return "Laisse rouler sans forcer : récupère avant la suite."
    cap = f" sous {context.zone_two_max_bpm} bpm" if context.zone_two_max_bpm else ""
    return f"Portion roulante : endurance{cap}, mange et bois ici."


def _arrival_at(sections: list[CourseSection], distance_km: float) -> float | None:
    previous_arrival = 0.0
    for section in sections:
        if section.arrival_minutes is None or section.minutes is None:
            return None
        if distance_km <= section.end_km or section is sections[-1]:
            share = (
                (distance_km - section.start_km) / section.distance_km
                if section.distance_km > 0
                else 1.0
            )
            share = min(1.0, max(0.0, share))
            return round(previous_arrival + section.minutes * share, 1)
        previous_arrival = section.arrival_minutes
    return None


def _waypoint_passes(
    sections: list[CourseSection],
    waypoints: list[CourseWaypoint],
    context: PaceContext,
) -> list[WaypointPass]:
    arrivals = [_arrival_at(sections, waypoint.distance_km) for waypoint in waypoints]
    total = sections[-1].arrival_minutes if sections else None
    fluids = context.fluids_per_hour or _DEFAULT_FLUIDS_ML
    carbs = context.carbohydrates_per_hour or _DEFAULT_CARBS_G

    passes: list[WaypointPass] = []
    for index, (waypoint, arrival) in enumerate(zip(waypoints, arrivals)):
        advice = None
        if waypoint.kind == "aid" and arrival is not None and total is not None:
            next_arrival = next(
                (
                    arrivals[other]
                    for other in range(index + 1, len(waypoints))
                    if waypoints[other].kind == "aid"
                    and arrivals[other] is not None
                    and waypoints[other].distance_km > waypoint.distance_km
                ),
                total,
            )
            gap = max(0.0, (next_arrival or total) - arrival)
            if gap >= 10:
                gels = max(1, round(carbs * gap / 60 / (context.gel_carbs_g or _GEL_CARBS_G)))
                destination = (
                    "la prochaine" if next_arrival != total else "l'arrivée"
                )
                advice = (
                    f"Environ {format_minutes(gap)} jusqu'à {destination} : "
                    f"pars avec {format_liters(fluids * gap / 60)} d'eau et "
                    f"{gels} gel{'s' if gels > 1 else ''} ou l'équivalent."
                )
        passes.append(WaypointPass(waypoint=waypoint, arrival_minutes=arrival, advice=advice))
    return passes


def format_liters(milliliters: float) -> str:
    liters = max(0.1, round(milliliters / 1000, 1))
    text = f"{liters:.1f}".replace(".", ",")
    return f"{text.removesuffix(',0')} L"


def format_minutes(minutes: float) -> str:
    total = int(round(minutes))
    hours, rest = divmod(total, 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


# --------------------------------------------------------------------------
# Stockage compact et affichage
# --------------------------------------------------------------------------


def points_to_json(points: tuple[CoursePoint, ...] | list[CoursePoint]) -> list[list[float | None]]:
    return [
        [point.latitude, point.longitude, point.distance_m, point.elevation_m]
        for point in points
    ]


def points_from_json(raw: object) -> list[CoursePoint]:
    points: list[CoursePoint] = []
    if not isinstance(raw, list):
        return points
    for item in raw:
        if not isinstance(item, (list, tuple)) or len(item) != 4:
            continue
        latitude, longitude, distance, elevation = item
        points.append(
            CoursePoint(
                latitude=float(latitude),
                longitude=float(longitude),
                distance_m=float(distance),
                elevation_m=None if elevation is None else float(elevation),
            )
        )
    return points


def waypoints_to_json(waypoints: tuple[CourseWaypoint, ...] | list[CourseWaypoint]) -> list[dict]:
    return [
        {
            "name": waypoint.name,
            "kind": waypoint.kind,
            "distance_km": waypoint.distance_km,
            "latitude": waypoint.latitude,
            "longitude": waypoint.longitude,
        }
        for waypoint in waypoints
    ]


def waypoints_from_json(raw: object) -> list[CourseWaypoint]:
    waypoints: list[CourseWaypoint] = []
    if not isinstance(raw, list):
        return waypoints
    for item in raw:
        if not isinstance(item, dict):
            continue
        try:
            waypoints.append(
                CourseWaypoint(
                    name=str(item["name"]),
                    kind=str(item.get("kind") or "point"),
                    distance_km=float(item["distance_km"]),
                    latitude=float(item["latitude"]),
                    longitude=float(item["longitude"]),
                )
            )
        except (KeyError, TypeError, ValueError):
            continue
    return waypoints


def downsample(points: list[CoursePoint], count: int) -> list[CoursePoint]:
    if len(points) <= count:
        return points
    step = (len(points) - 1) / (count - 1)
    return [points[round(index * step)] for index in range(count)]
