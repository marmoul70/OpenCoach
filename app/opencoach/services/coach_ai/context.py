"""Situation de l'athlète résumée pour CoachIA, calculée par OpenCoach.

Le texte est construit sans IA, à partir des mêmes données que les pages :
profil, forme, ressenti, séances, sorties, programme et courses. Chaque
rubrique est indépendante : une donnée absente ou en erreur est omise, sans
empêcher la discussion.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity as ActivityModel
from opencoach.database.models import AthleteProfile, Race, TrainingSession, WeeklyTrainingPlan
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.database.repositories import SqlWellnessRepository
from opencoach.database.repositories.sql_activity import SqlActivityRepository
from opencoach.database.repositories.sql_daily_checkin import SqlDailyCheckInRepository
from opencoach.planning.athlete.level import LEVEL_LABELS, TOLERANCE_LABELS
from opencoach.readiness import ReadinessService
from opencoach.services.training_focus import load_focus_status
from opencoach.services.coach_ai import page_data
from opencoach.services.device_status import fitness_status, recovery_reading

logger = logging.getLogger(__name__)

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)
# Une consigne de séance au plus, pour garder le résumé court.
_DESCRIPTION_CHARS = 700


def french_day(day: date) -> str:
    return f"{_DAYS[day.weekday()]} {day.day} {_MONTHS[day.month - 1]} {day.year}"


def _short_day(day: date) -> str:
    return f"{_DAYS[day.weekday()]} {day.day:02d}/{day.month:02d}"


def _duration(seconds: float | None) -> str:
    total = int(seconds or 0)
    hours, minutes = divmod(total // 60, 60)
    return f"{hours} h {minutes:02d}" if hours else f"{minutes} min"


def _pace(speed_mps: float | None) -> str:
    if not speed_mps:
        return "?"
    seconds = 1000 / speed_mps
    return f"{int(seconds // 60)}:{int(seconds % 60):02d}/km"


def _number(value: float | None, digits: int = 1) -> str:
    if value is None:
        return "?"
    text = f"{value:.{digits}f}".replace(".", ",")
    return text.removesuffix(",0") if digits == 1 else text


def _profile(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return []
    lines = ["## Profil"]
    lines.append(
        f"VMA {_number(profile.vma)} km/h, FC max {profile.max_heart_rate or '?'}, FC repos "
        f"{profile.resting_heart_rate or '?'}, SV1 {profile.threshold_heart_rate_1 or '?'}, "
        f"SV2 {profile.threshold_heart_rate_2 or '?'}, poids {_number(profile.weight_kg)} kg."
    )
    zones = profile.heart_rate_zones or {}
    caps = [
        f"{name.upper()} ≤ {zone['max_bpm']}"
        for name, zone in sorted(zones.items())
        if isinstance(zone, dict) and zone.get("max_bpm")
    ]
    if caps:
        lines.append("Zones FC (haut de zone) : " + ", ".join(caps) + ".")
    habits = []
    if profile.weekly_sessions:
        habits.append(f"{profile.weekly_sessions} séances")
    if profile.weekly_duration_minutes:
        habits.append(_duration(profile.weekly_duration_minutes * 60))
    if profile.weekly_distance_km:
        habits.append(f"{_number(profile.weekly_distance_km)} km")
    if habits:
        lines.append("Semaine habituelle (moyenne) : " + ", ".join(habits) + ".")
    if profile.sport_disciplines:
        lines.append("Disciplines : " + ", ".join(profile.sport_disciplines) + ".")
    level = LEVEL_LABELS.get(profile.experience, profile.experience).lower()
    tolerance = TOLERANCE_LABELS.get(profile.fatigue_tolerance, "Normal").lower()
    lines.append(f"Niveau : {level} ; tolérance à la fatigue : {tolerance}.")
    if profile.birth_date:
        age = today.year - profile.birth_date.year - (
            (today.month, today.day) < (profile.birth_date.month, profile.birth_date.day)
        )
        lines.append(f"Âge : {age} ans.")
    return lines


def _coros(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    status = fitness_status(db, athlete_profile_id)
    parts = []
    fitness = status.get("fitness") or {}
    recovery = status.get("recovery") or {}
    if fitness.get("vo2max"):
        parts.append(f"VO2max {fitness['vo2max']}")
    if fitness.get("threshold_pace_seconds_per_km"):
        seconds = fitness["threshold_pace_seconds_per_km"]
        parts.append(f"allure seuil {seconds // 60}:{seconds % 60:02d}/km")
    if recovery.get("recovery_percent") is not None and not recovery.get("stale"):
        parts.append(f"récupération {recovery['recovery_percent']} %")
    return ["## Montre COROS", ", ".join(parts) + "."] if parts else []


def _readiness(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    service = ReadinessService(
        SqlWellnessRepository(db),
        daily_checkin_repository=SqlDailyCheckInRepository(db),
        coros_recovery_provider=lambda profile_id, day: recovery_reading(db, profile_id, day),
    )
    readiness = service.calculate(athlete_profile_id, today).readiness
    lines = ["## Forme du jour", f"Score {_number(readiness.score, 0)}\u00a0% ({readiness.level})."]
    lines.extend(f"- {signal.reason}" for signal in readiness.signals if signal.reason)
    return lines


def _checkins(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    rows = db.scalars(
        select(DailyCheckIn)
        .where(DailyCheckIn.athlete_profile_id == athlete_profile_id)
        .where(DailyCheckIn.date >= today - timedelta(days=6))
        .order_by(DailyCheckIn.date)
    ).all()
    lines = ["## Ressenti des 7 derniers jours (énergie et bien-être sur 5)"]
    noted = {row.date: row for row in rows}
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        row = noted.get(day)
        if row is None:
            lines.append(f"- {_short_day(day)} : pas noté")
            continue
        extras = []
        if row.illness:
            extras.append("malade")
        if row.unavailable:
            extras.append("pas disponible")
        if row.pain_locations:
            spots = [" ".join(str(value) for value in spot.values() if value) for spot in row.pain_locations]
            extras.append("gêne : " + ", ".join(spot for spot in spots if spot))
        if row.note:
            extras.append(f"note « {row.note[:200]} »")
        suffix = f" ({' ; '.join(extras)})" if extras else ""
        lines.append(f"- {_short_day(day)} : énergie {row.energy_rating}, bien-être {row.pain_wellness_rating}{suffix}")
    return lines


def _session_line(session: TrainingSession) -> str:
    figures = [f"{session.duration_minutes} min"] if session.duration_minutes else []
    if session.distance_km:
        figures.append(f"{_number(session.distance_km)} km")
    if session.elevation_gain_m:
        figures.append(f"D+ {session.elevation_gain_m:.0f} m")
    return f"{_short_day(session.date)} · {session.title} · {' · '.join(figures)} · {session.status}"


def _sessions(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    rows = db.scalars(
        select(TrainingSession)
        .where(TrainingSession.athlete_profile_id == athlete_profile_id)
        .where(TrainingSession.date >= today - timedelta(days=7))
        .where(TrainingSession.date <= today + timedelta(days=10))
        .order_by(TrainingSession.date)
    ).all()
    lines = ["## Séances du plan (7 jours passés, 10 à venir)"]
    if not rows:
        lines.append("Aucune séance prévue sur cette période.")
    for session in rows:
        lines.append(f"- {_session_line(session)}")
    upcoming = [
        session for session in rows
        if today <= session.date <= today + timedelta(days=1) and session.status == "planned" and session.description
    ]
    for session in upcoming:
        lines.append(f"\nConsigne de la séance du {_short_day(session.date)} ({session.title}) :")
        lines.append(session.description[:_DESCRIPTION_CHARS])
    return lines


def _activities(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    activities = SqlActivityRepository(db).list_activities_between(athlete_profile_id, today - timedelta(days=14), today)
    lines = ["## Sorties des 14 derniers jours"]
    if not activities:
        lines.append("Aucune sortie enregistrée.")
    for activity in sorted(activities, key=lambda item: item.start_at):
        day = (activity.start_at_local or activity.start_at).date()
        figures = [activity.sport_type, f"{(activity.distance_m or 0) / 1000:.1f} km".replace(".", ",")]
        figures.append(_duration(activity.moving_time_seconds or activity.elapsed_time_seconds))
        if activity.distance_m:
            figures.append(_pace(activity.average_speed_mps))
        if activity.elevation_gain_m:
            figures.append(f"D+ {activity.elevation_gain_m:.0f} m")
        if activity.average_heart_rate:
            figures.append(f"FC moy {activity.average_heart_rate:.0f}")
        lines.append(f"- {_short_day(day)} · {activity.name} · {' · '.join(figures)}")
    return lines


def _plan(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    monday = today - timedelta(days=today.weekday())
    plans = db.scalars(
        select(WeeklyTrainingPlan)
        .where(WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id)
        .where(WeeklyTrainingPlan.week_start >= monday)
        .order_by(WeeklyTrainingPlan.week_start)
        .limit(2)
    ).all()
    if not plans:
        return []
    lines = ["## Programme"]
    for plan in plans:
        label = "cette semaine" if plan.week_start == monday else f"semaine du {_short_day(plan.week_start)}"
        lines.append(f"- {label} : phase {plan.phase}, semaine {plan.week_type or 'normale'}")
    return lines


def _race_line(race: Race) -> str:
    figures = [f"{_number(race.distance_km)} km"]
    if race.elevation_gain_m:
        figures.append(f"D+ {race.elevation_gain_m:.0f} m")
    if race.target_time_minutes:
        figures.append(f"objectif {_duration(race.target_time_minutes * 60)}")
    return f"{french_day(race.date)} · {race.name} · {race.race_type} · {' · '.join(figures)} · priorité {race.priority} · {race.status}"


def _focus(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    status = load_focus_status(db, athlete_profile_id, today=today)
    if status is None or status.key == "unknown":
        return []
    lines = [f"## Point faible pour {status.race_name}"]
    if status.label is None:
        return [*lines, "Rien ne ressort nettement : plan équilibré."]
    lines.append(f"{status.label[0].upper()}{status.label[1:]}. {status.reason or ''} {status.effect or ''}".strip())
    return lines


def _races(db: Session, athlete_profile_id: UUID, today: date) -> list[str]:
    races = db.scalars(
        select(Race).where(Race.athlete_profile_id == athlete_profile_id).order_by(Race.date)
    ).all()
    upcoming = [race for race in races if race.date >= today][:4]
    past = [race for race in races if race.date < today][-2:]
    if not upcoming and not past:
        return []
    lines = ["## Courses"]
    lines.extend(f"- à venir : {_race_line(race)}" for race in upcoming)
    lines.extend(f"- passée : {_race_line(race)}" for race in past)
    return lines


_SECTIONS: tuple[Callable[[Session, UUID, date], list[str]], ...] = (
    _profile, _coros, _readiness, _checkins, _sessions, _activities, _plan, _focus, _races,
)


def athlete_situation(db: Session, athlete_profile_id: UUID, today: date | None = None) -> str:
    """Résumé texte de la situation, rubrique par rubrique."""

    day = today or date.today()
    lines = [f"Nous sommes le {french_day(day)}."]
    for section in _SECTIONS:
        try:
            part = section(db, athlete_profile_id, day)
        except Exception:  # une rubrique en échec ne doit pas bloquer la discussion
            logger.info("CoachIA : rubrique %s indisponible", section.__name__, exc_info=True)
            db.rollback()
            continue
        if part:
            lines.append("")
            lines.extend(part)
    return "\n".join(lines)


def page_details(db: Session, athlete_profile_id: UUID, page: dict | None) -> str | None:
    """Ce que l'athlète regarde quand il écrit : séance, sortie ou course."""

    if not page or not page.get("id"):
        return None
    kind = page.get("kind")
    if kind == "activity" and page.get("provider"):
        # Adresse d'une sortie : /activities/<fournisseur>/<identifiant du fournisseur>.
        found = db.scalar(
            select(ActivityModel.id)
            .where(ActivityModel.athlete_profile_id == athlete_profile_id)
            .where(ActivityModel.provider == str(page["provider"]))
            .where(ActivityModel.provider_activity_id == str(page["id"]))
        )
        if found is None:
            return None
        page = {**page, "id": str(found)}
    try:
        item_id = UUID(str(page["id"]))
    except ValueError:
        return None
    if kind == "session":
        session = db.get(TrainingSession, item_id)
        if session is None or session.athlete_profile_id != athlete_profile_id:
            return None
        text = f"L'athlète regarde la séance : {_session_line(session)}."
        if session.description:
            text += f"\nConsigne :\n{session.description[:_DESCRIPTION_CHARS * 2]}"
        extra = page_data.session_extra(db, athlete_profile_id, session)
        return text + ("\n" + "\n".join(extra) if extra else "")
    if kind == "race":
        race = db.get(Race, item_id)
        if race is None or race.athlete_profile_id != athlete_profile_id:
            return None
        text = f"L'athlète regarde la course : {_race_line(race)}."
        if race.notes:
            text += f"\nNotes : {race.notes[:500]}"
        return text
    if kind == "activity":
        activity = SqlActivityRepository(db).get_activity(athlete_profile_id, item_id)
        if activity is None:
            return None
        day = (activity.start_at_local or activity.start_at).date()
        text = (
            f"L'athlète regarde la sortie du {french_day(day)} : {activity.name}, {activity.sport_type}, "
            f"{(activity.distance_m or 0) / 1000:.1f} km, {_duration(activity.moving_time_seconds)}, "
            f"D+ {activity.elevation_gain_m or 0:.0f} m, FC moyenne {activity.average_heart_rate or '?'}"
            + (f", FC max {activity.max_heart_rate:.0f}" if getattr(activity, "max_heart_rate", None) else "")
            + "."
        )
        extra = page_data.activity_extra(db, athlete_profile_id, item_id)
        return text + ("\n" + "\n".join(extra) if extra else "")
    return None
