"""Zones d'allure « niveau de course » calées sur l'allure seuil COROS.

COROS ne transmet que le niveau global et l'allure seuil : les quatre
zones (endurance, seuil, vitesse, sprint) sont recalculées avec les
mêmes proportions que l'application COROS (seuil 4:45 → endurance
5:41–6:45, seuil 4:39–5:08, vitesse 4:13–4:38, sprint < 4:13), et le
temps passé dans chacune vient des sorties réelles. Règles déterministes.
"""

from __future__ import annotations

from dataclasses import dataclass

# (clé, libellé, facteur le plus rapide, facteur le plus lent) × allure seuil.
_ZONES = (
    ("endurance", "Endurance", 1.196, 1.421),
    ("threshold", "Seuil", 0.979, 1.081),
    ("speed", "Vitesse", 0.888, 0.976),
    ("sprint", "Sprint", None, 0.888),
)
# Un écart plus long entre deux points est une pause.
_MAX_STEP_SECONDS = 30


@dataclass(frozen=True, slots=True)
class PaceZone:
    key: str
    label: str
    fastest_seconds_per_km: int | None  # None : pas de limite (sprint)
    slowest_seconds_per_km: int

    def contains(self, pace: float) -> bool:
        fast = self.fastest_seconds_per_km
        return (fast is None or pace >= fast) and pace < self.slowest_seconds_per_km


def pace_zones(threshold_seconds_per_km: int) -> tuple[PaceZone, ...]:
    return tuple(
        PaceZone(
            key=key,
            label=label,
            fastest_seconds_per_km=round(threshold_seconds_per_km * fast) if fast else None,
            slowest_seconds_per_km=round(threshold_seconds_per_km * slow),
        )
        for key, label, fast, slow in _ZONES
    )


def seconds_in_zones(
    zones: tuple[PaceZone, ...],
    samples: list[tuple[list[float | None], list[float | None]]],
    fallbacks: list[tuple[float, float]] = (),
) -> dict[str, float]:
    """Secondes passées dans chaque zone.

    ``samples`` : (temps, vitesse m/s) d'une sortie ; ``fallbacks`` : (vitesse
    moyenne, durée) des sorties sans flux, comptées en entier dans une zone.
    """

    totals = {zone.key: 0.0 for zone in zones}

    def add(speed: float | None, seconds: float) -> None:
        if not speed or speed <= 0 or seconds <= 0:
            return
        pace = 1000 / speed
        for zone in zones:
            if zone.contains(pace):
                totals[zone.key] += seconds
                return

    for times, speeds in samples:
        for index in range(1, min(len(times), len(speeds))):
            previous, current = times[index - 1], times[index]
            if previous is None or current is None:
                continue
            step = current - previous
            if 0 < step <= _MAX_STEP_SECONDS:
                add(speeds[index], step)
    for speed, seconds in fallbacks:
        add(speed, seconds)
    return totals
