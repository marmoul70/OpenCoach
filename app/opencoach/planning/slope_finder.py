"""« Trouver une pente » : montées d'une pente donnée dans une trace (règles pures).

Une trace (sortie de l'athlète avec l'altitude de la montre ; en secours,
route ou chemin de la carte avec l'altitude IGN) est rééchantillonnée tous
les 25 m. Une montée retenue est
le plus long tronçon dont la pente moyenne tombe dans la zone choisie, sans
replat ni descente à l'intérieur, ni mur bien plus raide que la zone.
La même trace lue à l'envers donne les descentes.

Pour une séance de côte, la longueur utile d'une répétition est estimée
d'après la durée prévue, l'allure de l'effort (part de la VMA) et le coût
personnel des pentes ; la récupération compare le temps prévu au temps de
la redescente en trottinant.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace

from opencoach.planning.race_course import haversine_m

STEP_M = 25.0
# Fenêtre de mesure de la pente (pente « locale »).
_WINDOW_M = 50.0
# Tolérance sous la zone à l'intérieur d'une montée (un léger replat passe).
_DIP_ALLOWANCE = 0.025
# Au-dessus de la zone, un passage plus raide est accepté jusqu'à cet écart.
_WALL_ALLOWANCE = 0.06
# Deux montées identiques : départs et arrivées à moins de cette distance.
_SAME_PLACE_M = 60.0

# Zones prédéfinies : (clé, libellé, pente mini %, pente maxi %, usage).
GRADE_ZONES: tuple[tuple[str, str, int, int, str], ...] = (
    ("gentle", "Douce", 3, 6, "Seuil en montée, allure trail"),
    ("hill", "Côte", 6, 10, "Fractionné en côte classique"),
    ("steep", "Raide", 10, 15, "Force, côtes courtes"),
    ("very_steep", "Très raide", 15, 35, "Marche rapide, bâtons"),
)

# Séances qui se font sur une pente, et ce qu'elles cherchent.
UPHILL_TYPES = frozenset({"uphill_threshold", "uphill_strength", "uphill_strength_endurance"})
DOWNHILL_TYPES = frozenset({"downhill_specificity"})
SLOPE_SESSION_TYPES = UPHILL_TYPES | DOWNHILL_TYPES
# Zone par défaut quand la séance ne donne pas de fourchette.
_DEFAULT_BAND = {
    "uphill_threshold": (6, 10),
    "uphill_strength_endurance": (6, 10),
    "uphill_strength": (10, 15),
    "downhill_specificity": (6, 10),
}
# Intensité de l'effort, en part de la VMA sur le plat.
_EFFORT_VMA_SHARE = {
    "uphill_threshold": 0.845,
    "uphill_strength_endurance": 0.80,
    "uphill_strength": 0.95,
    "downhill_specificity": 0.80,
}
# Redescente ou retour en trottinant : footing facile.
_EASY_VMA_SHARE = 0.65
_BAND_TEXT = re.compile(r"entre (\d+) et (\d+)\s*%")

Point = tuple[float, float, float]
Position = tuple[float, float]


@dataclass(frozen=True, slots=True)
class Climb:
    points: tuple[Point, ...]
    length_m: float
    gain_m: float
    avg_grade: float
    max_grade: float
    # Nombre de tes sorties passées par le pied puis le haut (0 : trouvée sur la carte).
    runs: int = 0
    name: str | None = None


@dataclass(frozen=True, slots=True)
class RepTarget:
    repetitions: int
    work_seconds: float | None
    work_meters: float | None
    recovery_seconds: float | None


@dataclass(frozen=True, slots=True)
class LengthEstimate:
    meters: int
    speed_kmh: float
    grade: float
    work_seconds: float | None
    return_seconds: int
    recovery_seconds: float | None
    note: str


def zone_band(key: str) -> tuple[int, int] | None:
    for zone_key, _label, low, high, _use in GRADE_ZONES:
        if zone_key == key:
            return low, high
    return None


def session_band(session_type: str, description: str | None) -> tuple[int, int]:
    """Fourchette de pente d'une séance : celle écrite par le coach, sinon la zone type."""

    found = _BAND_TEXT.search(description or "")
    if found:
        low, high = int(found.group(1)), int(found.group(2))
        if 0 < low < high <= 40:
            return low, high
    return _DEFAULT_BAND.get(session_type, (6, 10))


def rep_target(work_structure: dict | None) -> RepTarget | None:
    """Répétitions d'une séance, lues dans sa structure de travail."""

    if not isinstance(work_structure, dict):
        return None
    for block in work_structure.get("intervals") or []:
        if not isinstance(block, dict):
            continue
        work = _seconds(block.get("work_duration"), block.get("work_unit"))
        meters = block.get("work_distance_meters")
        if work is None and not meters:
            continue
        return RepTarget(
            repetitions=int(block.get("repetitions") or 1),
            work_seconds=work,
            work_meters=float(meters) if meters else None,
            recovery_seconds=_seconds(block.get("recovery_duration"), block.get("recovery_unit")),
        )
    return None


def _seconds(value, unit) -> float | None:
    if not isinstance(value, (int, float)) or value <= 0:
        return None
    return float(value) * (60 if str(unit or "minutes").startswith("min") else 1)


def estimate_length(
    target: RepTarget,
    *,
    session_type: str,
    vma_kmh: float,
    band: tuple[int, int],
    factor: Callable[[float], float],
) -> LengthEstimate | None:
    """Longueur d'une répétition et temps de retour au pied (approximatifs)."""

    if vma_kmh <= 0:
        return None
    downhill = session_type in DOWNHILL_TYPES
    # Pente type de la zone, un peu sous le milieu : les côtes réelles varient.
    grade = (band[0] + (band[1] - band[0]) * 0.4) / 100
    signed = -grade if downhill else grade
    flat = vma_kmh * _EFFORT_VMA_SHARE.get(session_type, 0.85)
    speed = flat / max(factor(signed), 0.5)
    if target.work_meters:
        meters = target.work_meters
    elif target.work_seconds:
        meters = speed / 3.6 * target.work_seconds
    else:
        return None
    easy = vma_kmh * _EASY_VMA_SHARE / max(factor(grade if downhill else -grade), 0.5)
    back = meters / (easy / 3.6)
    rounded = int(round(meters / 50) * 50)
    return LengthEstimate(
        meters=max(rounded, 50),
        speed_kmh=round(speed, 1),
        grade=round(grade * 100, 1),
        work_seconds=target.work_seconds,
        return_seconds=int(round(back)),
        recovery_seconds=target.recovery_seconds,
        note=_return_note(back, target.recovery_seconds, downhill),
    )


def _return_note(back: float, recovery: float | None, downhill: bool) -> str:
    way = "remonter en marchant ou en trottinant" if downhill else "redescendre en trottinant"
    minutes = _minutes(back)
    if not recovery:
        return f"Compte environ {minutes} pour {way}."
    if back > recovery * 1.3:
        return (
            f"Pour {way}, compte environ {minutes}, plus que la récupération prévue "
            f"({_minutes(recovery)}) : la récupération dure le temps du retour, c'est normal."
        )
    if back < recovery * 0.6:
        return (
            f"Le retour prend environ {minutes} ; finis la récupération prévue "
            f"({_minutes(recovery)}) au pied avant de repartir."
        )
    return f"Le retour (environ {minutes}) tient dans la récupération prévue ({_minutes(recovery)})."


def _minutes(seconds: float) -> str:
    total = int(round(seconds))
    minutes, rest = divmod(total, 60)
    if minutes == 0:
        return f"{rest} s"
    return f"{minutes} min" if rest < 10 else f"{minutes} min {rest:02d}"


def resample(positions: Sequence[Position], step: float = STEP_M) -> list[Position]:
    """Positions régulières tous les ``step`` mètres le long d'un tracé sans altitude."""

    if len(positions) < 2:
        return list(positions)
    out = [positions[0]]
    carried = 0.0
    for (lat1, lon1), (lat2, lon2) in zip(positions, positions[1:]):
        segment = haversine_m(lat1, lon1, lat2, lon2)
        if segment <= 0:
            continue
        position = step - carried
        while position <= segment:
            ratio = position / segment
            out.append((lat1 + (lat2 - lat1) * ratio, lon1 + (lon2 - lon1) * ratio))
            position += step
        carried = segment - (position - step)
    return out


def resample_track(points: Sequence[tuple[float, float, float | None]], step: float = STEP_M) -> list[Point]:
    """Trace avec altitude (sortie) rééchantillonnée ; altitudes interpolées."""

    usable = [(lat, lon, ele) for lat, lon, ele in points if ele is not None]
    if len(usable) < 2:
        return []
    out: list[Point] = [usable[0]]
    carried = 0.0
    for (lat1, lon1, e1), (lat2, lon2, e2) in zip(usable, usable[1:]):
        segment = haversine_m(lat1, lon1, lat2, lon2)
        # Saut de position (perte du GPS) : on coupe plutôt que de relier.
        if segment <= 0 or segment > 200:
            carried = 0.0 if segment > 200 else carried
            continue
        position = step - carried
        while position <= segment:
            ratio = position / segment
            out.append((lat1 + (lat2 - lat1) * ratio, lon1 + (lon2 - lon1) * ratio, e1 + (e2 - e1) * ratio))
            position += step
        carried = segment - (position - step)
    return out


def _smooth(values: list[float], radius: int) -> list[float]:
    if radius <= 0:
        return values
    out = []
    for index in range(len(values)):
        window = values[max(0, index - radius): index + radius + 1]
        out.append(sum(window) / len(window))
    return out


def find_climbs(
    samples: Sequence[Point],
    *,
    low: float,
    high: float,
    min_length: float,
    step: float = STEP_M,
    smooth: int = 1,
    both_ways: bool = True,
) -> list[Climb]:
    """Montées de pente moyenne entre ``low`` et ``high`` %, d'au moins ``min_length`` m."""

    found = _climbs_one_way(list(samples), low / 100, high / 100, min_length, step, smooth)
    if both_ways:
        found += _climbs_one_way(list(reversed(samples)), low / 100, high / 100, min_length, step, smooth)
    return found


def _climbs_one_way(samples: list[Point], low: float, high: float, min_length: float, step: float, smooth: int) -> list[Climb]:
    if len(samples) < 3:
        return []
    elevations = _smooth([point[2] for point in samples], smooth)
    span = max(1, round(_WINDOW_M / step))
    local = [
        (elevations[min(index + span, len(elevations) - 1)] - elevations[index]) / (span * step)
        for index in range(len(elevations) - 1)
    ]
    climbs: list[Climb] = []
    index = 0
    while index < len(local):
        if local[index] < low - _DIP_ALLOWANCE:
            index += 1
            continue
        end = index
        while end < len(local) and local[end] >= low - _DIP_ALLOWANCE:
            end += 1
        best = _best_section(elevations, local, index, end, low, high, min_length, step)
        if best is not None:
            start, stop = best
            climbs.append(_climb(samples, elevations, local, start, stop, step))
        index = end
    return climbs


def _best_section(
    elevations: list[float],
    local: list[float],
    first: int,
    last: int,
    low: float,
    high: float,
    min_length: float,
    step: float,
) -> tuple[int, int] | None:
    """Plus long tronçon [début, fin] (indices d'échantillons) dans la zone."""

    need = max(1, math.ceil(min_length / step))
    best: tuple[int, int] | None = None
    for start in range(first, last):
        steepest = -math.inf
        for stop in range(start + 1, last + 1):
            steepest = max(steepest, local[stop - 1])
            if steepest > high + _WALL_ALLOWANCE:
                break
            size = stop - start
            if size < need or (best is not None and size <= best[1] - best[0]):
                continue
            grade = (elevations[stop] - elevations[start]) / (size * step)
            if low <= grade <= high:
                best = (start, stop)
    return best


def _climb(samples: list[Point], elevations: list[float], local: list[float], start: int, stop: int, step: float) -> Climb:
    length = (stop - start) * step
    gain = elevations[stop] - elevations[start]
    section = local[start:stop] or [gain / length]
    return Climb(
        points=tuple((lat, lon, round(elevations[i], 1)) for i, (lat, lon, _e) in enumerate(samples[start: stop + 1], start)),
        length_m=round(length),
        gain_m=round(gain),
        avg_grade=round(gain / length * 100, 1),
        max_grade=round(max(section) * 100, 1),
    )


def same_place(first: Climb, second: Climb, tolerance: float = _SAME_PLACE_M) -> bool:
    a0, a1 = first.points[0], first.points[-1]
    b0, b1 = second.points[0], second.points[-1]
    return (
        haversine_m(a0[0], a0[1], b0[0], b0[1]) <= tolerance
        and haversine_m(a1[0], a1[1], b1[0], b1[1]) <= tolerance
    )


def overlaps(first: Climb, second: Climb, tolerance: float = 40.0, share: float = 0.7) -> bool:
    """Même montée vue deux fois : la plus courte suit la plus longue sur 70 % au moins."""

    short, long_ = sorted((first, second), key=lambda climb: climb.length_m)
    index = TrackIndex(long_.points)
    close = sum(1 for lat, lon, _e in short.points if index.near(lat, lon, tolerance))
    return close >= share * len(short.points)


def merge_runs(climbs: list[Climb]) -> list[Climb]:
    """Une montée courue plusieurs fois : une seule ligne, avec le nombre de passages."""

    groups: list[list[Climb]] = []
    for climb in sorted(climbs, key=lambda item: -item.length_m):
        for group in groups:
            if same_place(group[0], climb) or overlaps(group[0], climb):
                group.append(climb)
                break
        else:
            groups.append([climb])
    return [replace(group[0], runs=len(group)) for group in groups]


def remove_known(discovered: list[Climb], known: list[Climb]) -> list[Climb]:
    """Montées de la carte déjà dans tes sorties : on garde celles de tes sorties."""

    return [
        climb for climb in discovered
        if not any(same_place(climb, item) or overlaps(climb, item) for item in known)
    ]


def distance_from(center: Position, climb: Climb) -> float:
    lat, lon, _ele = climb.points[0]
    return haversine_m(center[0], center[1], lat, lon)


def simplify(points: Sequence[Point], every: int = 2) -> list[Point]:
    """Allège un tracé pour l'affichage, en gardant le premier et le dernier point."""

    if len(points) <= 3:
        return list(points)
    kept = list(points[::every])
    if kept[-1] != points[-1]:
        kept.append(points[-1])
    return kept



class TrackIndex:
    """Points d'une sortie rangés par case d'environ 30 m, pour savoir vite où elle passe."""

    _CELL = 0.0003

    def __init__(self, samples: Sequence[Point]):
        self.samples = samples
        self._cells: dict[tuple[int, int], list[int]] = {}
        self._scale = 1 / max(0.2, math.cos(math.radians(samples[0][0]))) if samples else 1.0
        for index, (lat, lon, _ele) in enumerate(samples):
            self._cells.setdefault(self._cell(lat, lon), []).append(index)

    def _cell(self, lat: float, lon: float) -> tuple[int, int]:
        return int(lat // self._CELL), int(lon // (self._CELL * self._scale))

    def near(self, lat: float, lon: float, tolerance: float = 30.0) -> list[int]:
        row, column = self._cell(lat, lon)
        found = []
        for d_row in (-1, 0, 1):
            for d_column in (-1, 0, 1):
                for index in self._cells.get((row + d_row, column + d_column), ()):
                    point = self.samples[index]
                    if haversine_m(lat, lon, point[0], point[1]) <= tolerance:
                        found.append(index)
        return found


def passes_through(index: TrackIndex, climb: Climb, step: float = STEP_M) -> bool:
    """La sortie passe par le pied puis par le haut, à peu près sur la longueur de la montée."""

    if not index.samples:
        return False
    foot, top = climb.points[0], climb.points[-1]
    starts = index.near(foot[0], foot[1])
    if not starts:
        return False
    ends = index.near(top[0], top[1])
    longest = climb.length_m * 1.6 / step
    return any(0 < end - start <= longest for start in starts for end in ends)


@dataclass(frozen=True, slots=True)
class WayChain:
    positions: tuple[Position, ...]
    name: str | None


def chain_ways(ways: Sequence) -> list[WayChain]:
    """Relie les tronçons d'une même route coupée aux carrefours.

    Chaque ``way`` a ``nodes``, ``positions`` et ``name``. À un nœud, deux
    bouts se continuent s'ils repartent presque à l'opposé l'un de l'autre
    (moins de 40° d'écart avec la ligne droite) ; les meilleures paires d'abord.
    """

    ends: dict[int, list[tuple[int, bool]]] = {}
    for index, way in enumerate(ways):
        ends.setdefault(way.nodes[0], []).append((index, True))
        ends.setdefault(way.nodes[-1], []).append((index, False))

    link: dict[tuple[int, bool], tuple[int, bool]] = {}
    for at_node in ends.values():
        if len(at_node) < 2:
            continue
        bearings = {end: _leaving_bearing(ways[end[0]], end[1]) for end in at_node}
        pairs = sorted(
            (abs(180 - _angle(bearings[a], bearings[b])), a, b)
            for i, a in enumerate(at_node) for b in at_node[i + 1:]
            if a[0] != b[0]
        )
        for straightness, a, b in pairs:
            if straightness > 40:
                break
            if a in link or b in link:
                continue
            link[a] = b
            link[b] = a

    chains = []
    seen: set[int] = set()
    free = [index for index in range(len(ways)) if (index, True) not in link or (index, False) not in link]
    for first in free + list(range(len(ways))):
        if first in seen:
            continue
        # Entrée par le bout libre ; une boucle fermée part de n'importe où.
        index, from_start = first, (first, True) not in link
        positions: list[Position] = []
        names: list[str] = []
        while index not in seen:
            seen.add(index)
            way = ways[index]
            points = list(way.positions) if from_start else list(reversed(way.positions))
            positions.extend(points if not positions else points[1:])
            if way.name:
                names.append(way.name)
            following = link.get((index, not from_start))
            if following is None:
                break
            index, from_start = following
        chains.append(WayChain(
            positions=tuple(positions),
            name=max(set(names), key=names.count) if names else None,
        ))
    return chains


def _leaving_bearing(way, at_start: bool) -> float:
    points = way.positions if at_start else tuple(reversed(way.positions))
    origin = points[0]
    # Direction sur une vingtaine de mètres, pas sur le premier point seul.
    target = points[-1]
    for point in points[1:]:
        if haversine_m(origin[0], origin[1], point[0], point[1]) >= 20:
            target = point
            break
    return _bearing(origin, target)


def _bearing(a: Position, b: Position) -> float:
    lat1, lat2 = math.radians(a[0]), math.radians(b[0])
    dlon = math.radians(b[1] - a[1])
    x = math.sin(dlon) * math.cos(lat2)
    y = math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlon)
    return math.degrees(math.atan2(x, y)) % 360


def _angle(a: float, b: float) -> float:
    difference = abs(a - b) % 360
    return 360 - difference if difference > 180 else difference


# ---------------------------------------------------------------- séance sur la pente

# Échauffement le plus long que l'athlète peut demander pour rejoindre une côte.
MAX_WARMUP_MINUTES = 60

# Allure des trajets aller et retour : milieu de la zone d'échauffement (60–70 % de la VMA).
# Plus lente que l'endurance facile : le temps estimé ne doit pas faire arriver en retard.
EASY_RUN_VMA_SHARE = 0.65
# Écart (s) sous lequel un trajet « vaut » l'échauffement ou le retour au calme prévus.
_CLOSE_ENOUGH_S = 120
_TOO_LONG_S = 300


@dataclass(frozen=True, slots=True)
class WorkoutPlan:
    """Une séance de côte faite depuis un lieu : aller, répétitions, retour."""

    repetitions: int
    rep_m: int
    climb_m: int
    work_seconds: int
    rest_seconds: int
    approach_m: int
    approach_seconds: int
    warmup_seconds: int | None
    back_m: int
    back_seconds: int
    after_seconds: int | None
    total_seconds: int
    planned_seconds: int | None
    notes: tuple[str, ...]
    # Côte trop loin pour l'échauffement prévu : durée d'échauffement à proposer (min).
    warmup_needed_minutes: int | None = None


def track_length(points: Sequence[Sequence[float]]) -> float:
    return sum(haversine_m(a[0], a[1], b[0], b[1]) for a, b in zip(points, points[1:], strict=False))


def cut_to_length(points: Sequence[Point], meters: float) -> list[Point]:
    """Début d'un tracé, jusqu'à ``meters`` mètres (le point de demi-tour)."""

    kept = [points[0]]
    done = 0.0
    for previous, point in zip(points, points[1:], strict=False):
        done += haversine_m(previous[0], previous[1], point[0], point[1])
        kept.append(point)
        if done >= meters:
            break
    return kept


def duration_text(seconds: float) -> str:
    """« 45 min », « 1 h 35 »."""

    minutes = max(1, int(round(seconds / 60)))
    if minutes < 60:
        return f"{minutes} min"
    return f"{minutes // 60} h {minutes % 60:02d}"


def workout_plan(
    *,
    climb_m: float,
    approach_m: float,
    back_m: float,
    repetitions: int,
    estimate: LengthEstimate | None,
    warmup_seconds: float | None,
    after_seconds: float | None,
    planned_seconds: float | None,
    easy_speed: float,
    downhill: bool,
) -> WorkoutPlan:
    """``easy_speed`` : allure des trajets (m/s), celle de l'échauffement."""

    easy = max(easy_speed, 1.5)
    rep_m = min(climb_m, estimate.meters) if estimate else climb_m
    if estimate and estimate.work_seconds:
        work = estimate.work_seconds
    elif estimate:
        work = rep_m / (estimate.speed_kmh / 3.6)
    else:
        work = rep_m / (easy * 0.85)
    back_rep = estimate.return_seconds * rep_m / estimate.meters if estimate else rep_m / (easy * 0.9)
    rest = max(back_rep, (estimate.recovery_seconds or 0) if estimate else 0)
    approach = approach_m / easy
    back = back_m / easy
    on_site_warmup = max(0.0, (warmup_seconds or 0) - approach)
    # Fin de séance prévue après les répétitions (endurance facile, retour au calme) : le retour en fait partie.
    on_site_after = max(0.0, (after_seconds or 0) - back)
    total = approach + on_site_warmup + repetitions * (work + rest) + back + on_site_after

    notes: list[str] = []
    end = "en bas" if downhill else "en haut"
    needed = needed_warmup_minutes(approach, warmup_seconds)
    if needed is not None and needed > MAX_WARMUP_MINUTES:
        notes.append(
            f"La côte est à {_km(approach_m)} par le plus court, environ {duration_text(approach)} à ton allure "
            f"d'échauffement : c'est trop loin pour un échauffement, choisis un départ plus proche."
        )
        needed = None
    elif needed is not None:
        notes.append(
            f"La côte est à {_km(approach_m)} par le plus court, environ {duration_text(approach)} à ton allure "
            f"d'échauffement : allonge l'échauffement à {needed} min pour y arriver avant la première répétition."
        )
    elif warmup_seconds and approach < warmup_seconds - _CLOSE_ENOUGH_S:
        notes.append(
            f"Le trajet aller prend environ {duration_text(approach)} : termine l'échauffement sur place "
            f"({duration_text(on_site_warmup)} de plus) avant la première répétition."
        )
    else:
        notes.append(f"Le trajet aller (environ {duration_text(approach)}) sert d'échauffement.")
    if estimate and estimate.work_seconds and climb_m < estimate.meters * 0.9:
        notes.append(
            f"La côte fait {int(round(climb_m, -1))} m, moins que la longueur visée ({estimate.meters} m) : "
            f"arrivé {end}, continue à la même allure jusqu'au bout des {_minutes(work)}."
        )
    elif climb_m > rep_m + 50:
        notes.append(f"Chaque répétition s'arrête vers {int(round(rep_m, -1))} m : le parcours y marque le demi-tour.")
    if after_seconds and back < after_seconds - _CLOSE_ENOUGH_S:
        notes.append(
            f"Après les répétitions, la séance prévoit encore {duration_text(after_seconds)} faciles : le trajet retour en "
            f"couvre environ {duration_text(back)}, ajoute {duration_text(on_site_after)} de footing tranquille avant de rentrer."
        )
    elif after_seconds and back > after_seconds + _TOO_LONG_S:
        notes.append(
            f"Le trajet retour (environ {duration_text(back)}) dure plus que la fin de séance prévue "
            f"({duration_text(after_seconds)}) : rentre tranquillement."
        )
    else:
        notes.append(f"Le trajet retour (environ {duration_text(back)}) fait la fin de séance, tranquillement.")
    if planned_seconds:
        gap = total - planned_seconds
        if gap > _TOO_LONG_S:
            notes.append(
                f"Au total, environ {duration_text(total)} pour {duration_text(planned_seconds)} prévues : "
                f"{duration_text(gap)} de plus, à cause des trajets."
            )
        elif gap < -_TOO_LONG_S:
            notes.append(
                f"Au total, environ {duration_text(total)} pour {duration_text(planned_seconds)} prévues : "
                f"{duration_text(-gap)} de moins, la côte est tout près."
            )
        else:
            notes.append(f"Au total, environ {duration_text(total)}, comme prévu.")
    return WorkoutPlan(
        repetitions=repetitions,
        rep_m=int(round(rep_m)),
        climb_m=int(round(climb_m)),
        work_seconds=int(round(work)),
        rest_seconds=int(round(rest)),
        approach_m=int(round(approach_m)),
        approach_seconds=int(round(approach)),
        warmup_seconds=int(warmup_seconds) if warmup_seconds else None,
        back_m=int(round(back_m)),
        back_seconds=int(round(back)),
        after_seconds=int(after_seconds) if after_seconds else None,
        total_seconds=int(round(total)),
        planned_seconds=int(planned_seconds) if planned_seconds else None,
        notes=tuple(notes),
        warmup_needed_minutes=needed,
    )


def needed_warmup_minutes(approach_seconds: float, warmup_seconds: float | None) -> int | None:
    """Échauffement à prévoir quand l'aller le plus court ne laisse plus la marge voulue.

    L'aller doit tenir dans 92 % de l'échauffement (marge pour ne pas que la
    montre lance la répétition en chemin) ; sinon, l'échauffement qui le
    permet (aller ≈ 87,5 % de l'échauffement), arrondi à la minute au-dessus.
    """

    if not warmup_seconds or approach_seconds <= warmup_seconds * _DETOUR_LONG:
        return None
    return int(math.ceil(approach_seconds / DETOUR_AIM / 60))


def _km(meters: float) -> str:
    return f"{meters / 1000:.1f} km".replace(".", ",")


# ---------------------------------------------------------------- détours de l'aller et du retour

# Un trajet direct plus court que le temps à faire de plus de 2 min reçoit un détour.
DETOUR_MIN_GAP_S = 120
# Marge du détour (demande de l'athlète) : arriver au pied de la côte un peu avant la fin de
# l'échauffement, pour que la montre ne lance pas la répétition en chemin. On vise la distance
# faite à l'allure d'échauffement moins 12,5 % (10 à 15 %), acceptée entre 82 et 92 %.
DETOUR_AIM = 0.875
_DETOUR_SHORT = 0.82
_DETOUR_LONG = 0.92


def detour_score(length_m: float, target_m: float) -> float:
    """Écart à la longueur visée ; être trop long compte double. 0 = parfait."""

    aim = target_m * DETOUR_AIM
    gap = (length_m - aim) / target_m
    return 2 * gap if gap > 0 else -gap


def detour_fits(length_m: float, target_m: float) -> bool:
    return target_m * _DETOUR_SHORT <= length_m <= target_m * _DETOUR_LONG


def detour_via(a: Position, b: Position, sum_m: float, side: int, angle: float = 90.0) -> Position:
    """Point de passage W tel que |AW| + |WB| ≈ ``sum_m`` (à vol d'oiseau).

    W est sur l'ellipse de foyers A et B, du côté ``side`` (+1 à gauche de A→B,
    −1 à droite) : l'aller et le retour passent ainsi de part et d'autre.
    ``angle`` (degrés) déplace W le long de l'ellipse : 90 = à mi-chemin.
    """

    lat0 = (a[0] + b[0]) / 2
    kx = 111_320 * math.cos(math.radians(lat0))
    ky = 110_540
    ax, ay = a[1] * kx, a[0] * ky
    bx, by = b[1] * kx, b[0] * ky
    dx, dy = bx - ax, by - ay
    distance = math.hypot(dx, dy)
    half_major = max(sum_m / 2, distance / 2 + 1)
    half_minor = math.sqrt(max(half_major**2 - (distance / 2) ** 2, 1.0))
    if distance < 1:
        ux, uy = 1.0, 0.0
    else:
        ux, uy = dx / distance, dy / distance
    # Perpendiculaire à gauche de A→B.
    px, py = -uy, ux
    theta = math.radians(angle)
    along = -half_major * math.cos(theta)
    across = half_minor * math.sin(theta) * (1 if side >= 0 else -1)
    cx, cy = (ax + bx) / 2, (ay + by) / 2
    x = cx + along * ux + across * px
    y = cy + along * uy + across * py
    return (y / ky, x / kx)


def split_at(points: Sequence[Sequence], via: Position) -> tuple[list, list]:
    """Coupe un tracé A→W→B au point le plus proche de W (deux tronçons qui se touchent)."""

    best = min(
        range(1, len(points) - 1) if len(points) > 2 else range(len(points)),
        key=lambda index: haversine_m(points[index][0], points[index][1], via[0], via[1]),
    )
    return list(points[: best + 1]), list(points[best:])
