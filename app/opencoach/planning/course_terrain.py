"""Relief de la course visée, pour des séances spécifiques au parcours.

À partir des tronçons du parcours GPX (``build_course_plan``), on garde
les grandes montées et descentes : pente, longueur, dénivelé et durée
estimée. Les séances de côte et de descente s'en servent pour choisir
la pente du terrain d'entraînement et la longueur des répétitions.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from opencoach.planning.race_course import CourseSection

# Montée ou descente prise en compte : au moins ce dénivelé.
_MIN_FEATURE_ELEVATION_M = 100.0
# Répétitions allongées au-delà de ces durées de course.
LONG_CLIMB_MINUTES = 30.0
LONG_DESCENT_MINUTES = 15.0


@dataclass(frozen=True, slots=True)
class TerrainFeature:
    kind: str  # climb, descent
    start_km: float
    end_km: float
    elevation_m: float
    grade_percent: float
    minutes: float | None

    @property
    def distance_km(self) -> float:
        return self.end_km - self.start_km


@dataclass(frozen=True, slots=True)
class CourseTerrain:
    race_name: str
    race_date: date
    climbs: tuple[TerrainFeature, ...]
    descents: tuple[TerrainFeature, ...]
    # Sans trace GPX : relief estimé depuis la distance et le D+ déclarés.
    estimate: TerrainEstimate | None = None

    @property
    def main_climb(self) -> TerrainFeature | None:
        return self.climbs[0] if self.climbs else None

    @property
    def main_descent(self) -> TerrainFeature | None:
        return self.descents[0] if self.descents else None

    @property
    def long_climbs(self) -> bool:
        if self.estimate is not None:
            return self.estimate.climb_minutes >= LONG_CLIMB_MINUTES
        climb = self.main_climb
        return climb is not None and (climb.minutes or 0) >= LONG_CLIMB_MINUTES

    @property
    def long_descents(self) -> bool:
        if self.estimate is not None:
            return self.estimate.descent_minutes >= LONG_DESCENT_MINUTES
        descent = self.main_descent
        return descent is not None and (descent.minutes or 0) >= LONG_DESCENT_MINUTES

    def climb_grade_range(self) -> tuple[int, int] | None:
        if self.estimate is not None:
            return self.estimate.grades
        return _grade_range(self.climbs)

    def descent_grade_range(self) -> tuple[int, int] | None:
        if self.estimate is not None:
            return self.estimate.grades
        return _grade_range(self.descents)


@dataclass(frozen=True, slots=True)
class TerrainEstimate:
    """Relief probable d'une course sans trace GPX."""

    distance_km: float
    elevation_gain_m: float
    grades: tuple[int, int]
    climb_elevation_m: float
    climb_minutes: float
    descent_minutes: float

    @property
    def meters_per_km(self) -> float:
        return self.elevation_gain_m / self.distance_km


# Course trop peu vallonnée pour des séances de relief spécifiques.
_MIN_ESTIMATE_GAIN_M = 200.0
_MIN_ESTIMATE_METERS_PER_KM = 10.0
# Une grande montée environ tous les 12 km.
_KM_PER_CLIMB = 12.0
# Vitesses verticales prudentes d'un coureur de trail amateur.
_CLIMB_VERTICAL_M_PER_HOUR = 600.0
_DESCENT_VERTICAL_M_PER_HOUR = 1000.0
# Pentes probables selon le dénivelé moyen par kilomètre.
_GRADES_BY_DENSITY: tuple[tuple[float, tuple[int, int]], ...] = (
    (20.0, (4, 8)),
    (35.0, (6, 10)),
    (50.0, (8, 14)),
    (70.0, (10, 18)),
)
_STEEPEST_GRADES = (15, 25)


def estimate_course_terrain(
    *,
    race_name: str,
    race_date: date,
    distance_km: float | None,
    elevation_gain_m: float | None,
) -> CourseTerrain | None:
    """Relief générique à partir de la distance et du D+ de la course."""

    if not distance_km or distance_km <= 0 or not elevation_gain_m:
        return None
    density = elevation_gain_m / distance_km
    if (
        elevation_gain_m < _MIN_ESTIMATE_GAIN_M
        or density < _MIN_ESTIMATE_METERS_PER_KM
    ):
        return None
    grades = next(
        (grades for limit, grades in _GRADES_BY_DENSITY if density < limit),
        _STEEPEST_GRADES,
    )
    climbs = max(1, round(distance_km / _KM_PER_CLIMB))
    climb_elevation = elevation_gain_m / climbs
    return CourseTerrain(
        race_name=race_name,
        race_date=race_date,
        climbs=(),
        descents=(),
        estimate=TerrainEstimate(
            distance_km=distance_km,
            elevation_gain_m=elevation_gain_m,
            grades=grades,
            climb_elevation_m=round(climb_elevation),
            climb_minutes=round(climb_elevation / _CLIMB_VERTICAL_M_PER_HOUR * 60),
            descent_minutes=round(climb_elevation / _DESCENT_VERTICAL_M_PER_HOUR * 60),
        ),
    )


def _grade_range(features: tuple[TerrainFeature, ...]) -> tuple[int, int] | None:
    """Fourchette de pente des grandes montées (ou descentes) du parcours."""

    if not features:
        return None
    grades = [abs(feature.grade_percent) for feature in features]
    low, high = round(min(grades)), round(max(grades))
    if high - low < 2:
        # Une seule pente : petite marge de part et d'autre.
        low, high = low - 1, high + 1
    return max(3, low), max(5, high)


def _merge(sections: list[CourseSection]) -> list[TerrainFeature]:
    """Regroupe les tronçons consécutifs de même sens (montée découpée)."""

    features: list[TerrainFeature] = []
    group: list[CourseSection] = []

    def flush() -> None:
        if not group:
            return
        kind = group[0].kind
        elevation = sum(
            section.elevation_gain_m if kind == "climb" else section.elevation_loss_m
            for section in group
        )
        distance = sum(section.distance_km for section in group)
        minutes = (
            None
            if any(section.minutes is None for section in group)
            else sum(section.minutes or 0 for section in group)
        )
        if elevation >= _MIN_FEATURE_ELEVATION_M and distance > 0:
            grade = elevation / (distance * 1000) * 100
            features.append(
                TerrainFeature(
                    kind=kind,
                    start_km=group[0].start_km,
                    end_km=group[-1].end_km,
                    elevation_m=round(elevation),
                    grade_percent=round(grade if kind == "climb" else -grade, 1),
                    minutes=None if minutes is None else round(minutes),
                )
            )
        group.clear()

    for section in sections:
        if section.kind not in {"climb", "descent"}:
            flush()
            continue
        if group and group[0].kind != section.kind:
            flush()
        group.append(section)
    flush()
    return features


def build_course_terrain(
    *,
    race_name: str,
    race_date: date,
    sections: tuple[CourseSection, ...] | list[CourseSection],
) -> CourseTerrain | None:
    """Grandes montées et descentes du parcours, la plus forte d'abord."""

    features = _merge(list(sections))
    climbs = sorted(
        (feature for feature in features if feature.kind == "climb"),
        key=lambda feature: feature.elevation_m,
        reverse=True,
    )[:3]
    descents = sorted(
        (feature for feature in features if feature.kind == "descent"),
        key=lambda feature: feature.elevation_m,
        reverse=True,
    )[:3]
    if not climbs and not descents:
        return None
    return CourseTerrain(
        race_name=race_name,
        race_date=race_date,
        climbs=tuple(climbs),
        descents=tuple(descents),
    )


def _format_minutes(minutes: float) -> str:
    total = int(round(minutes))
    if total < 60:
        return f"{total} min"
    hours, rest = divmod(total, 60)
    return f"{hours} h {rest:02d}"


def _describe_feature(feature: TerrainFeature) -> str:
    distance = f"{feature.distance_km:.1f}".replace(".", ",")
    text = f"km {feature.start_km:.0f} : {distance} km à {abs(feature.grade_percent):.0f} %"
    if feature.minutes is not None:
        text += f", environ {_format_minutes(feature.minutes)}"
    return text


def _estimate_intro(terrain: CourseTerrain, estimate: TerrainEstimate) -> str:
    distance = f"{estimate.distance_km:.0f}"
    return (
        f"Spécifique « {terrain.race_name} » (sans trace GPX, d'après {distance} km "
        f"et {estimate.elevation_gain_m:.0f} m de D+, soit {estimate.meters_per_km:.0f} m/km)"
    )


def uphill_guidance(terrain: CourseTerrain) -> str | None:
    """Phrase d'objectif pour une séance de côte."""

    if terrain.estimate is not None:
        estimate = terrain.estimate
        low, high = estimate.grades
        return (
            f"{_estimate_intro(terrain, estimate)} — montées probables de {low} à {high} %, "
            f"environ {estimate.climb_elevation_m:.0f} m chacune "
            f"({_format_minutes(estimate.climb_minutes)} d'effort). "
            f"Choisis une côte entre {low} et {high} %. Importe la trace GPX pour un travail calé sur le vrai parcours."
        )

    grades = terrain.climb_grade_range()
    if grades is None:
        return None
    noun = "Grandes montées" if len(terrain.climbs) > 1 else "Grande montée"
    listed = " ; ".join(_describe_feature(feature) for feature in terrain.climbs)
    return (
        f"Spécifique « {terrain.race_name} » — {noun} : {listed}. "
        f"Choisis une côte entre {grades[0]} et {grades[1]} % pour travailler les mêmes pentes."
    )


def long_run_guidance(terrain: CourseTerrain | None, *, rehearsal: bool = False) -> str | None:
    """Phrase d'objectif pour la sortie longue : terrain proche de la course.

    ``rehearsal`` : sortie longue la plus longue avant la course,
    à vivre comme une répétition générale du jour J.
    """

    parts: list[str] = []
    grades = terrain.climb_grade_range() if terrain is not None else None
    if terrain is not None and grades is not None:
        parts.append(
            f"Pour « {terrain.race_name} » : choisis un parcours aux montées de "
            f"{grades[0]} à {grades[1]} %, comme celles de la course."
        )
    if rehearsal:
        parts.append(
            "Répétition générale : petit-déjeuner, tenue, chaussures, sac, boisson "
            "et alimentation du jour J, au rythme prévu pour la course."
        )
    return " ".join(parts) or None


def downhill_guidance(terrain: CourseTerrain) -> str | None:
    """Phrase d'objectif pour une séance de descente."""

    if terrain.estimate is not None:
        estimate = terrain.estimate
        low, high = estimate.grades
        return (
            f"{_estimate_intro(terrain, estimate)} — descentes probables de {low} à {high} %, "
            f"environ {_format_minutes(estimate.descent_minutes)} chacune. "
            f"Choisis une descente entre {low} et {high} %. Importe la trace GPX pour un travail calé sur le vrai parcours."
        )

    grades = terrain.descent_grade_range()
    if grades is None:
        return None
    noun = "Grandes descentes" if len(terrain.descents) > 1 else "Grande descente"
    listed = " ; ".join(_describe_feature(feature) for feature in terrain.descents)
    return (
        f"Spécifique « {terrain.race_name} » — {noun} : {listed}. "
        f"Choisis une descente entre {grades[0]} et {grades[1]} %, sur un terrain proche de celui de la course."
    )
