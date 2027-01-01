"""« Pourquoi cette séance, ce jour-là » : le rôle d'une séance dans sa semaine.

Le texte générique d'un type de séance (« construit la base d'endurance… »)
dit ce qu'est la séance, pas pourquoi elle tombe ici. Ce module le relie à ce
qui l'entoure : semaine allégée ou de charge, lendemain d'une sortie longue,
veille d'une séance clé, longueur de la sortie longue précédente, course
visée. Règles pures et déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.coaching.session_coach_note import DEMANDING_TYPES, STRENGTH_TYPES
from opencoach.coaching.weekly_review import PHASE_LABELS
from opencoach.models import TrainingSession
from opencoach.planning.weekly.training_focus import FOCUS_LABELS, FOCUS_SESSION_TYPES
from opencoach.training.session_execution.intensity import CEILING_SESSION_TYPES

TRAIL_ELEVATION_PER_KM = 20
MEANINGFUL_LONG_RUN_CHANGE = 0.1

_KEY_GOALS = {
    "threshold": "elle repousse l'allure que tu peux tenir longtemps",
    "tempo": "elle t'habitue à tenir une allure soutenue",
    "aerobic_endurance": "elle élève ton allure d'endurance sans grosse fatigue",
    "vo2max": "elle élève ton plafond, ce qui rend toutes les autres allures plus faciles",
    "speed_development": "elle travaille la vitesse et l'économie de foulée",
    "uphill_strength": "elle construit la force dont tu as besoin en montée",
    "uphill_strength_endurance": "elle construit la force dont tu as besoin en montée",
    "uphill_threshold": "elle travaille ton cardio en montée, là où se font les écarts en trail",
    "downhill_specificity": "elle prépare tes cuisses et ta technique aux descentes",
    "race_specific": "elle te fait courir à l'allure du jour J",
}


@dataclass(frozen=True, slots=True)
class PurposeRace:
    name: str
    day: date
    distance_km: float | None
    elevation_gain_m: float | None


@dataclass(frozen=True, slots=True)
class PurposeInputs:
    session: TrainingSession
    # Séances de la semaine (lundi à dimanche) et des jours qui l'encadrent,
    # annulées exclues.
    week: tuple[TrainingSession, ...] = ()
    phase: str | None = None
    phase_week: int | None = None
    week_type: str | None = None
    # Dernière sortie longue avant celle-ci (pour comparer la durée).
    previous_long_minutes: int | None = None
    race: PurposeRace | None = None
    # Priorité du bloc (weekly/training_focus.py).
    focus: str | None = None


def session_purpose(data: PurposeInputs) -> str | None:
    """Une à deux phrases ; None si rien de plus utile que le texte générique."""

    session = data.session
    if session.type in ("rest", "supplementary"):
        return None
    race = data.race
    days_to_race = (race.day - session.date).days if race is not None else None
    if days_to_race is not None and 0 <= days_to_race <= 7:
        return _race_week(session, race, days_to_race)

    week = _week_label(data)
    if session.type == "long_endurance":
        role = _long_run(data)
    elif session.type in DEMANDING_TYPES or session.type in _KEY_GOALS:
        role = _key_session(data)
    elif session.type in STRENGTH_TYPES:
        role = _strength(data)
    elif session.type in CEILING_SESSION_TYPES:
        role = _easy(data)
    else:
        return None
    if role is None:
        return None
    role = role[0].upper() + role[1:]
    if session.type in FOCUS_SESSION_TYPES.get(data.focus or "", ()):
        role += f" Elle travaille aussi ta priorité du moment : {FOCUS_LABELS[data.focus]}."
    return f"{week}. {role}" if week else role


# --- Semaine -----------------------------------------------------------------


def _week_label(data: PurposeInputs) -> str | None:
    if data.week_type == "recovery":
        return "Semaine allégée"
    if data.phase == "taper":
        return "Affûtage"
    label = PHASE_LABELS.get(data.phase or "")
    if label is None:
        return None
    return f"{label}, semaine {data.phase_week}" if data.phase_week else label


def _race_week(session: TrainingSession, race: PurposeRace, days: int) -> str:
    when = "demain" if days == 1 else ("aujourd'hui" if days == 0 else f"dans {days} jours")
    if session.type in DEMANDING_TYPES:
        return (
            f"Semaine de course ({race.name} {when}) : un rappel court pour garder "
            "des jambes vives, pas pour progresser. Ne force aucune répétition."
        )
    if session.type in STRENGTH_TYPES:
        return f"Semaine de course ({race.name} {when}) : léger, juste pour garder le geste."
    return (
        f"Semaine de course ({race.name} {when}) : on garde l'habitude de courir, "
        "sans rien ajouter à la fatigue. La forme est déjà là."
    )


# --- Rôles -------------------------------------------------------------------


def _easy(data: PurposeInputs) -> str:
    session = data.session
    yesterday = _on(data.week, session.date - timedelta(days=1))
    tomorrow = _on(data.week, session.date + timedelta(days=1))
    if any(item.type == "long_endurance" for item in yesterday):
        return (
            "au lendemain de la sortie longue, elle fait tourner des jambes fatiguées "
            "et ajoute du volume sans charge. Plus lent que d'habitude, c'est normal."
        )
    key = next((item for item in tomorrow if _is_key(item)), None)
    if key is not None:
        return (
            f"veille de {_name(key)}, elle doit rester vraiment facile pour que tu y "
            "arrives frais. C'est demain que ça compte."
        )
    if data.week_type == "recovery":
        return (
            "elle entretient ton endurance sans ajouter de fatigue, pour que ton corps "
            "assimile le travail des semaines précédentes."
        )
    return (
        "elle ajoute du volume facile, la base sur laquelle reposent tes séances clés. "
        "Trop vite, elle te volerait de la fraîcheur pour elles."
    )


def _long_run(data: PurposeInputs) -> str:
    session = data.session
    minutes = session.duration_minutes or 0
    previous = data.previous_long_minutes
    race = data.race
    target = f" pour {race.name}" if race is not None else ""
    if previous and minutes:
        change = (minutes - previous) / previous
        if change <= -MEANINGFUL_LONG_RUN_CHANGE:
            why = (
                "pour assimiler" if data.week_type == "recovery" else "pour garder de la fraîcheur"
            )
            return (
                f"plus courte que la précédente ({_duration(previous)}) {why}, en gardant "
                "l'habitude de la durée."
            )
        if change >= MEANINGFUL_LONG_RUN_CHANGE:
            return (
                f"un cran au-dessus de la précédente ({_duration(previous)}) : c'est en "
                f"allongeant pas à pas que tu construis l'endurance{target}."
            )
        return "même durée que la précédente : on consolide avant d'allonger à nouveau."
    return f"la séance qui construit l'endurance{target}, la plus importante à garder."


def _key_session(data: PurposeInputs) -> str:
    session = data.session
    goal = _KEY_GOALS.get(str(session.type), "elle fait progresser ton allure")
    monday = session.date - timedelta(days=session.date.weekday())
    keys = [
        item
        for item in data.week
        if _is_key(item)
        and item.type != "long_endurance"
        and monday <= item.date <= monday + timedelta(days=6)
    ]
    rank = (
        "la séance clé de la semaine"
        if len(keys) <= 1
        else "une des séances clés de la semaine"
    )
    text = f"{rank} : {goal}."
    race = data.race
    if race is not None and _is_trail(race) and session.type in ("uphill_strength", "uphill_strength_endurance"):
        text = f"{rank} : elle construit la force dont tu auras besoin dans les montées de {race.name}."
    return text


def _strength(data: PurposeInputs) -> str:
    race = data.race
    if data.week_type == "recovery":
        return (
            "le renforcement reste, même en semaine allégée : il protège tes jambes sans "
            "fatiguer le cœur."
        )
    if race is not None and _is_trail(race):
        return (
            f"des jambes solides encaissent mieux les descentes de {race.name} : c'est là "
            "que la fatigue musculaire se joue."
        )
    return "il protège tes tendons et rend ta foulée plus économique en fin de sortie."


# --- Outils ------------------------------------------------------------------


def _is_key(session: TrainingSession) -> bool:
    return session.type in DEMANDING_TYPES or session.type == "long_endurance"


def _on(week: tuple[TrainingSession, ...], day: date) -> list[TrainingSession]:
    return [item for item in week if item.date == day]


def _name(session: TrainingSession) -> str:
    title = session.title[0].lower() + session.title[1:] if session.title else "la séance"
    return f"« {title} »"


def _is_trail(race: PurposeRace) -> bool:
    return bool(race.distance_km) and (race.elevation_gain_m or 0) / race.distance_km >= TRAIL_ELEVATION_PER_KM


def _duration(minutes: int) -> str:
    if minutes < 60:
        return f"{minutes} min"
    rest = minutes % 60
    return f"{minutes // 60} h {rest:02d}" if rest else f"{minutes // 60} h"

