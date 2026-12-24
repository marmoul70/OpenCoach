"""Records personnels d'une sortie : meilleur temps de toujours ou de l'année
(1 km, 5 km, 10 km, semi, marathon) et plus longue sortie de l'année.

Règles pures, déterministes. Un record ne compte que s'il **bat** un temps existant :
la première fois qu'une distance est courue, ce n'est pas un record. La plus longue
sortie de l'année n'est annoncée qu'à partir de 10 km et après 5 sorties à pied dans l'année.
"""

from __future__ import annotations

from dataclasses import dataclass

DISTANCE_ORDER = ("1 km", "5 km", "10 km", "Semi", "Marathon")
LONGEST_MIN_METERS = 10_000.0
LONGEST_MIN_EARLIER_RUNS = 5


@dataclass(frozen=True, slots=True)
class PastRun:
    year: int
    distance_m: float
    efforts: dict[str, int]


@dataclass(frozen=True, slots=True)
class PersonalRecord:
    kind: str  # "all_time" | "year" | "longest_year"
    label: str
    value: float  # secondes pour un temps, mètres pour la plus longue sortie
    previous: float
    title: str


def clock(seconds: float) -> str:
    total = int(round(seconds))
    hours, rest = divmod(total, 3600)
    minutes, secs = divmod(rest, 60)
    return f"{hours}:{minutes:02d}:{secs:02d}" if hours else f"{minutes}:{secs:02d}"


def kilometers(meters: float) -> str:
    return f"{meters / 1000:.1f}".replace(".", ",") + "\u00a0km"


def find_records(
    *, year: int, distance_m: float | None, efforts: dict[str, int], earlier: list[PastRun],
) -> list[PersonalRecord]:
    records: list[PersonalRecord] = []
    for label in reversed(DISTANCE_ORDER):  # La plus longue distance d'abord.
        seconds = efforts.get(label)
        if seconds is None:
            continue
        all_time = [run.efforts[label] for run in earlier if label in run.efforts]
        this_year = [run.efforts[label] for run in earlier if run.year == year and label in run.efforts]
        if all_time and seconds < min(all_time):
            records.append(PersonalRecord("all_time", label, seconds, min(all_time), f"Record personnel sur {label}"))
        elif this_year and seconds < min(this_year):
            records.append(PersonalRecord("year", label, seconds, min(this_year), f"Meilleur {label} de l'année"))
    year_runs = [run.distance_m for run in earlier if run.year == year]
    if (
        distance_m is not None
        and distance_m >= LONGEST_MIN_METERS
        and len(year_runs) >= LONGEST_MIN_EARLIER_RUNS
        and distance_m > max(year_runs)
    ):
        records.append(PersonalRecord("longest_year", "Distance", distance_m, max(year_runs), "Plus longue sortie de l'année"))
    return records


def record_line(record: PersonalRecord) -> str:
    """Une phrase : « 10 km en 42:10, 25 s de mieux que ton ancien record. »"""
    if record.kind == "longest_year":
        return f"{kilometers(record.value)}, ta plus longue sortie de l'année (avant : {kilometers(record.previous)})."
    gain = int(round(record.previous - record.value))
    minutes, secs = divmod(gain, 60)
    if minutes == 0:
        gained = f"{secs}\u00a0s"
    else:
        gained = f"{minutes}\u00a0min\u00a0{secs:02d}" if secs else f"{minutes}\u00a0min"
    reference = "ton ancien record" if record.kind == "all_time" else "ton meilleur de l'année"
    return f"{record.label} en {clock(record.value)}, {gained} de mieux que {reference}."
