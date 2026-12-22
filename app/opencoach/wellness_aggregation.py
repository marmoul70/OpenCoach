"""Agrégation canonique des données Wellness importées dans OpenCoach.

Les fournisseurs sont des origines d'import, jamais des sources consultées par
les services métier. Chaque métrique est consolidée indépendamment par journée.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from opencoach.models import WellnessDay


WELLNESS_METRIC_FIELDS: tuple[str, ...] = (
    "fitness_ctl", "fatigue_atl", "ramp_rate",
    "resting_hr", "avg_hr", "min_hr", "max_hr",
    "hrv", "hrv_baseline", "stress_avg",
    "sleep_seconds", "sleep_score", "sleep_quality",
    "sleep_deep_seconds", "sleep_light_seconds",
    "sleep_rem_seconds", "sleep_awake_seconds",
    "avg_sleeping_hr", "min_sleeping_hr", "max_sleeping_hr",
    "spo2", "steps",
    "readiness_percent", "vo2max",
)

# Forme de fond, fatigue et rythme vont ensemble : chaque fournisseur a son
# échelle (COROS et Intervals diffèrent), on ne mélange jamais les deux.
_FORM_FIELDS = ("fitness_ctl", "fatigue_atl", "ramp_rate")


@dataclass(frozen=True, slots=True)
class WellnessAggregation:
    """Journées consolidées et traçabilité des valeurs retenues."""

    days: tuple[WellnessDay, ...]
    metric_sources: dict[str, dict[str, tuple[str, ...]]]
    conflicts: dict[str, tuple[str, ...]]


def _timestamp(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    # Les dates sans fuseau sont traitées comme UTC pour une comparaison stable.
    if value.tzinfo is None:
        from datetime import timezone
        return value.replace(tzinfo=timezone.utc)
    return value


def aggregate_wellness_days(days: list[WellnessDay]) -> WellnessAggregation:
    """Fusionne les lignes de tous les fournisseurs stockées dans OpenCoach.

    Une métrique est choisie indépendamment des autres. Chaque ligne est datée
    par sa mise à jour fournisseur ou, à défaut, par son écriture dans
    OpenCoach ; la plus récente l'emporte. Si plusieurs valeurs ont la même fraîcheur,
    la métrique est laissée inconnue plutôt que choisie arbitrairement.
    """
    grouped: dict[date, list[WellnessDay]] = {}
    for item in days:
        grouped.setdefault(item.date, []).append(item)

    merged_days: list[WellnessDay] = []
    all_sources: dict[str, dict[str, tuple[str, ...]]] = {}
    all_conflicts: dict[str, tuple[str, ...]] = {}

    for day in sorted(grouped):
        rows = grouped[day]
        values: dict[str, Any] = {}
        sources: dict[str, tuple[str, ...]] = {}
        conflicts: list[str] = []
        for field in WELLNESS_METRIC_FIELDS:
            candidates = [row for row in rows if getattr(row, field) is not None]
            if not candidates:
                continue
            # Fraîcheur d'une ligne : date de mise à jour fournisseur, à défaut
            # date d'écriture OpenCoach. Une ligne réécrite à chaque synchro
            # (Intervals) mais dont le contenu date d'il y a des semaines ne doit
            # pas l'emporter sur une mesure du jour sans horodatage fournisseur.
            row_stamps = [
                _timestamp(row.provider_updated_at) or _timestamp(row.stored_at)
                for row in candidates
            ]
            stamps = row_stamps if all(stamp is not None for stamp in row_stamps) else []
            distinct_all = {getattr(row, field) for row in candidates}
            if not stamps and len(distinct_all) > 1:
                conflicts.append(field)
                continue
            freshest = max(stamps) if stamps else None
            winners = [row for row, stamp in zip(candidates, stamps) if stamp == freshest] if freshest is not None else candidates
            distinct = {getattr(row, field) for row in winners}
            if len(distinct) > 1:
                conflicts.append(field)
                continue
            values[field] = getattr(winners[0], field)
            sources[field] = tuple(sorted({row.provider for row in winners}))

        _keep_form_pair(rows, values, sources, conflicts)

        timestamps = [
            stamp for stamp in (_timestamp(row.stored_at) for row in rows)
            if stamp is not None
        ]
        merged_days.append(WellnessDay(
            provider="opencoach",
            date=day,
            stored_at=max(timestamps) if timestamps else None,
            **values,
        ))
        all_sources[day.isoformat()] = sources
        if conflicts:
            all_conflicts[day.isoformat()] = tuple(sorted(conflicts))

    return WellnessAggregation(
        days=tuple(merged_days),
        metric_sources=all_sources,
        conflicts=all_conflicts,
    )


def _keep_form_pair(
    rows: list[WellnessDay],
    values: dict[str, Any],
    sources: dict[str, tuple[str, ...]],
    conflicts: list[str],
) -> None:
    """Forme et fatigue d'un seul fournisseur, le plus frais qui a les deux."""

    pairs = [row for row in rows if row.fitness_ctl is not None and row.fatigue_atl is not None]
    if not pairs:
        return
    # Un fournisseur qui ne reçoit pas les sorties (Intervals sans montre
    # reliée, par exemple) garde une forme presque nulle : on l'écarte.
    best = max(float(row.fitness_ctl) for row in pairs)
    seen_training = [row for row in pairs if float(row.fitness_ctl) >= best * 0.25]
    if len(seen_training) < len(pairs):
        pairs = seen_training
        sources.pop("fitness_ctl", None)
    same_source = (
        "fitness_ctl" in sources
        and sources.get("fitness_ctl") == sources.get("fatigue_atl")
        and len(sources["fitness_ctl"]) == 1
    )
    if same_source:
        return

    def freshness(row: WellnessDay):
        stamp = _timestamp(row.provider_updated_at) or _timestamp(row.stored_at)
        return stamp.timestamp() if stamp is not None else float("-inf")

    preferred = set(sources.get("fitness_ctl", ()))
    chosen = max(pairs, key=lambda row: (freshness(row), row.provider in preferred))
    for field in _FORM_FIELDS:
        value = getattr(chosen, field)
        if value is None:
            values.pop(field, None)
            sources.pop(field, None)
        else:
            values[field] = value
            sources[field] = (chosen.provider,)
        if field in conflicts:
            conflicts.remove(field)
