"""« Le mot du coach » : lecture de la semaine pour l'athlète.

Séance clé et pourquoi elle compte, progression de la sortie longue vers
le pic de la prochaine course, autres sports de la semaine passée et
données de profil à compléter.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import date

from opencoach.coaching.endurance import (
    LONG_RUN_SECONDS,
    EnduranceSummary,
    long_run_advice,
)
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    peak_long_run_minutes,
    peak_week_start,
)


@dataclass(frozen=True, slots=True)
class OutlookSession:
    date: date
    type: str
    title: str
    duration_minutes: int
    status: str
    elevation_gain_m: float | None = None


@dataclass(frozen=True, slots=True)
class OutlookActivity:
    sport_type: str
    moving_minutes: float


@dataclass(frozen=True, slots=True)
class OutlookRace:
    name: str
    date: date
    priority: str
    distance_km: float | None
    elevation_gain_m: float | None
    target_time_minutes: int | None
    expected_minutes: float | None = None


@dataclass(frozen=True, slots=True)
class OutlookItem:
    category: str
    title: str
    message: str


_WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)

# Ordre de priorité pour désigner la séance clé de la semaine.
_KEY_SESSION_REASONS = {
    "race_specific": "elle reproduit les conditions de ta course",
    "uphill_strength_endurance": "elle t'apprend à durer dans les longues montées",
    "uphill_threshold": "elle élève l'intensité que tu tiens en côte",
    "uphill_strength": "elle construit la force qui te fera monter plus vite",
    "downhill_specificity": "elle prépare tes cuisses aux descentes de course",
    "threshold": "elle repousse l'allure que tu tiens longtemps",
    "vo2max": "elle développe ton moteur aérobie",
    "speed_development": "elle améliore ta foulée et ton économie de course",
    "long_endurance": "elle construit l'endurance du jour de course",
}

_RUNNING_SPORTS = frozenset({"Run", "TrailRun", "Course extérieure", "Trail"})
# Types Intervals et libellés COROS, y compris les anciens codes bruts.
_CROSS_TRAINING_LABELS = {
    "Swim": "natation",
    "Natation piscine": "natation",
    "Eau libre": "natation",
    "Ride": "vélo",
    "VirtualRide": "vélo",
    "Vélo": "vélo",
    "Gravel": "vélo",
    "VTT": "vélo",
    "Vélo d'intérieur": "vélo",
    "COROS (201)": "vélo",
    "WeightTraining": "renforcement",
    "Renforcement musculaire": "renforcement",
    "Workout": "renforcement",
    "Entraînement hybride": "renforcement",
    "COROS (1200)": "renforcement",
    "Cardio en salle": "cardio en salle",
    "COROS (400)": "cardio en salle",
    "Yoga": "yoga",
    "COROS (904)": "yoga",
    "Walk": "marche",
    "Marche": "marche",
    "Randonnée": "marche",
    "COROS (900)": "marche",
}


def build_week_outlook(
    *,
    week_start: date,
    sessions: tuple[OutlookSession, ...],
    previous_long_run_minutes: int | None,
    previous_week_activities: tuple[OutlookActivity, ...],
    next_race: OutlookRace | None,
    missing_profile_fields: tuple[str, ...] = (),
    endurance: EnduranceSummary | None = None,
) -> tuple[OutlookItem, ...]:
    items = (
        _key_session(sessions),
        _long_run(sessions, previous_long_run_minutes, next_race, endurance),
        _cross_training(previous_week_activities),
        _missing_data(missing_profile_fields),
    )
    return tuple(item for item in items if item is not None)


def _key_session(sessions: tuple[OutlookSession, ...]) -> OutlookItem | None:
    candidates = [
        session
        for session in sessions
        if session.type in _KEY_SESSION_REASONS and session.status != "skipped"
    ]
    if not candidates:
        return None
    order = list(_KEY_SESSION_REASONS)
    key = min(candidates, key=lambda session: (order.index(session.type), session.date))
    day = _WEEKDAYS[key.date.weekday()]
    done = " (déjà faite, bravo)" if key.status == "completed" else ""
    return OutlookItem(
        category="key_session",
        title="Séance clé",
        message=(
            f"{key.title}, {day}{done} : {_KEY_SESSION_REASONS[key.type]}. "
            "Si la semaine se complique, c'est celle à garder ; arrive-y "
            "reposé, sans séance dure la veille."
        ),
    )


def _long_run(
    sessions: tuple[OutlookSession, ...],
    previous_minutes: int | None,
    race: OutlookRace | None,
    endurance: EnduranceSummary | None,
) -> OutlookItem | None:
    long_runs = [s for s in sessions if s.type == "long_endurance"]
    if not long_runs:
        return None
    long_run = max(long_runs, key=lambda session: session.duration_minutes)
    message = (
        f"{_WEEKDAYS[long_run.date.weekday()].capitalize()} : "
        f"{_format_duration(long_run.duration_minutes)}"
    )
    if long_run.elevation_gain_m:
        message += f" avec environ {int(long_run.elevation_gain_m)} m de D+"
    if previous_minutes:
        delta = long_run.duration_minutes - previous_minutes
        if delta > 0:
            message += f", {delta} min de plus que la précédente"
        elif delta < 0:
            message += ", plus courte que la précédente pour assimiler"
    message += "."

    if race is not None and race.distance_km:
        goal = RaceReadinessGoal(
            race_id=race.name,
            name=race.name,
            race_date=race.date,
            distance_km=race.distance_km,
            elevation_gain_m=race.elevation_gain_m,
            target_time_minutes=race.target_time_minutes,
            primary=race.priority == "primary",
            expected_minutes=race.expected_minutes,
        )
        peak = int(peak_long_run_minutes(goal))
        peak_week = peak_week_start(goal)
        if peak_week >= long_run.date:
            message += (
                f" Objectif pour {race.name} : monter progressivement "
                f"jusqu'à {_format_duration(peak)}, la semaine du "
                f"{peak_week.day} {_MONTHS[peak_week.month - 1]}."
            )
    if endurance is not None and long_run.duration_minutes * 60 >= LONG_RUN_SECONDS:
        message += f" {long_run_advice(endurance)}"
    return OutlookItem(
        category="long_run",
        title="Sortie longue",
        message=message,
    )


def _cross_training(
    activities: tuple[OutlookActivity, ...],
) -> OutlookItem | None:
    others = [
        activity
        for activity in activities
        if activity.sport_type not in _RUNNING_SPORTS
        and activity.sport_type in _CROSS_TRAINING_LABELS
    ]
    if not others:
        return None
    counts = Counter(_CROSS_TRAINING_LABELS[a.sport_type] for a in others)
    total = round(sum(a.moving_minutes for a in others))
    detail = ", ".join(
        f"{count} séance{'s' if count > 1 else ''} de {label}"
        for label, count in counts.most_common()
    )
    return OutlookItem(
        category="cross_training",
        title="Autres sports",
        message=(
            f"Semaine passée : {detail} ({_format_duration(total)} au total). "
            "Bon complément pour le cardio sans les chocs de la course : "
            "garde-les faciles, les jours sans course ou après une séance "
            "facile, jamais la veille de la séance clé."
        ),
    )


_MISSING_LABELS = {
    "nutrition": "tes besoins en course (glucides, eau, sodium par heure)",
    "threshold_heart_rate_2": "ton seuil 2 (une proposition t'attend dans ton profil)",
    "vma": "ta VMA",
    "heart_rate_zones": "tes zones cardiaques",
}


def _missing_data(fields: tuple[str, ...]) -> OutlookItem | None:
    labels = [_MISSING_LABELS[field] for field in fields if field in _MISSING_LABELS]
    if not labels:
        return None
    return OutlookItem(
        category="profile",
        title="À compléter",
        message=(
            "Pour des conseils plus précis, renseigne dans ton profil : "
            + " ; ".join(labels)
            + "."
        ),
    )


def _format_duration(minutes: int) -> str:
    hours, rest = divmod(int(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
