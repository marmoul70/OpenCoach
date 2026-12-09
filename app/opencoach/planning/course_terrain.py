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

    @property
    def main_climb(self) -> TerrainFeature | None:
        return self.climbs[0] if self.climbs else None

    @property
    def main_descent(self) -> TerrainFeature | None:
        return self.descents[0] if self.descents else None

    @property
    def long_climbs(self) -> bool:
        climb = self.main_climb
        return climb is not None and (climb.minutes or 0) >= LONG_CLIMB_MINUTES

    @property
    def long_descents(self) -> bool:
        descent = self.main_descent
        return descent is not None and (descent.minutes or 0) >= LONG_DESCENT_MINUTES

    def climb_grade_range(self) -> tuple[int, int] | None:
        return _grade_range(self.climbs)

    def descent_grade_range(self) -> tuple[int, int] | None:
        return _grade_range(self.descents)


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


def uphill_guidance(terrain: CourseTerrain) -> str | None:
    """Phrase d'objectif pour une séance de côte."""

    grades = terrain.climb_grade_range()
    if grades is None:
        return None
    noun = "Grandes montées" if len(terrain.climbs) > 1 else "Grande montée"
    listed = " ; ".join(_describe_feature(feature) for feature in terrain.climbs)
    return (
        f"Spécifique « {terrain.race_name} » — {noun} : {listed}. "
        f"Choisis une côte entre {grades[0]} et {grades[1]} % pour travailler les mêmes pentes."
    )


def downhill_guidance(terrain: CourseTerrain) -> str | None:
    """Phrase d'objectif pour une séance de descente."""

    grades = terrain.descent_grade_range()
    if grades is None:
        return None
    noun = "Grandes descentes" if len(terrain.descents) > 1 else "Grande descente"
    listed = " ; ".join(_describe_feature(feature) for feature in terrain.descents)
    return (
        f"Spécifique « {terrain.race_name} » — {noun} : {listed}. "
        f"Choisis une descente entre {grades[0]} et {grades[1]} %, sur un terrain proche de celui de la course."
    )
