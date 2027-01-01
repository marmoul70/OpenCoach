"""Météo prévue le jour d'une course (à partir de J-16)."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api.race_answers import RaceAcclimatizationAnswer, RaceWeatherAnswer
from opencoach.api.race_courses import load_race
from opencoach.api.races import get_race_repository, race_plan_input
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile
from opencoach.database.repositories import SqlRaceRepository
from opencoach.database.repositories.race_course_repository import get_race_course
from opencoach.database.session import get_db
from opencoach.planning.race_course import points_from_json
from opencoach.planning.race_plan import build_race_plan
from opencoach.weather.race_climate import race_climate, race_climate_lines
from opencoach.weather.race_weather import (
    FORECAST_HORIZON_DAYS,
    RaceWeatherError,
    geocode,
    race_forecast,
    race_weather_advice,
)

router = APIRouter(
    prefix="/api/races",
    tags=["races"],
)


def _position(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race_id: UUID,
    location_name: str,
) -> tuple[tuple[float, float] | None, str | None]:
    """Départ de la trace GPX, sinon lieu de la course, sinon ville du profil."""

    course = get_race_course(db, athlete_profile_id=athlete_profile_id, race_id=race_id)
    if course is not None:
        points = points_from_json(course.points)
        if points:
            return (points[0].latitude, points[0].longitude), "gpx"
    try:
        found = geocode(location_name)
    except RaceWeatherError:
        found = None
    if found is not None:
        return found, "location"
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is not None and profile.latitude is not None and profile.longitude is not None:
        return (profile.latitude, profile.longitude), "profile"
    return None, None


@router.get("/{race_id}/weather")
def get_race_weather(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceWeatherAnswer:
    """Prévisions du jour J et consignes (hydratation, tenue)."""

    race = load_race(repository, athlete_profile_id, race_id)
    today = date.today()
    days_until = (race.date - today).days
    base = {"days_until": days_until, "horizon_days": FORECAST_HORIZON_DAYS}
    if days_until < 0 or str(race.status) != "planned":
        return {**base, "status": "past"}
    position, source = _position(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
        location_name=race.location or "",
    )
    if days_until >= FORECAST_HORIZON_DAYS:
        # Trop tôt pour les prévisions : météo habituelle de la période.
        climate = None
        if position is not None:
            try:
                climate = race_climate(latitude=position[0], longitude=position[1], race_date=race.date)
            except RaceWeatherError:
                climate = None
        if climate is None:
            return {**base, "status": "too_early"}
        return {**base, "status": "too_early", "climate": climate, "climate_lines": race_climate_lines(climate)}
    if position is None:
        return {**base, "status": "no_location"}

    plan_input = race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id)
    plan = build_race_plan(plan_input, today=today)
    duration = plan.recommended_time_minutes or race.target_time_minutes
    try:
        weather = race_forecast(
            latitude=position[0],
            longitude=position[1],
            race_date=race.date,
            duration_minutes=duration,
            start_time=race.start_time,
        )
    except RaceWeatherError:
        raise HTTPException(status_code=503, detail="Prévisions indisponibles pour le moment.") from None
    if weather is None:
        return {**base, "status": "unavailable"}

    advice = race_weather_advice(weather, usual_fluids_per_hour_ml=plan_input.fluids_per_hour)
    return {
        **base,
        "status": "ok",
        "location": source,
        "start_time_known": race.start_time is not None,
        "weather": weather,
        "advice": list(advice.lines),
        "fluids_per_hour_ml": advice.fluids_per_hour_ml,
    }


def _timing_advice(db: Session, *, athlete_profile_id: UUID, race, today: date):
    """Nuit, départ matinal ou heures chaudes : essais à faire sur les sorties longues prévues."""

    from opencoach.database.models import TrainingSession
    from opencoach.planning.race_timing import SHOW_FROM_DAYS, LongRun, race_timing_advice, try_window

    if race.start_time is None or (race.date - today).days > SHOW_FROM_DAYS:
        return None
    try:
        plan = build_race_plan(race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id), today=today)
        duration = plan.recommended_time_minutes or race.target_time_minutes
    except Exception:  # noqa: BLE001 - sans estimation, on prend l'objectif
        duration = race.target_time_minutes
    if not duration:
        return None
    first, last = try_window(race.date)
    sessions = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.type == "long_endurance",
            TrainingSession.status == "planned",
            TrainingSession.date >= max(today, first),
            TrainingSession.date <= last,
        )
    ).all()
    gain = race.elevation_gain_m or 0.0
    trail = str(race.race_type or "") in {"trail", "ultra"} or (
        bool(race.distance_km) and gain / race.distance_km >= 10.0
    )
    return race_timing_advice(
        race_date=race.date,
        start_time=race.start_time,
        duration_minutes=int(duration),
        today=today,
        long_runs=[LongRun(session.date, session.duration_minutes) for session in sessions],
        trail=trail,
    )


@router.get("/{race_id}/acclimatization")
def get_race_acclimatization(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceAcclimatizationAnswer:
    """Chaleur prévue (ou habituelle), altitude du parcours et horaire de départ : comment s'y préparer."""

    from opencoach.planning.race_acclimatization import (
        SHOW_FROM_DAYS,
        altitude_acclimatization,
        course_altitude,
        heat_acclimatization,
    )

    race = load_race(repository, athlete_profile_id, race_id)
    today = date.today()
    days_until = (race.date - today).days
    if days_until < 0 or str(race.status) != "planned":
        return {"items": []}

    items = []
    course = get_race_course(db, athlete_profile_id=athlete_profile_id, race_id=race_id)
    points = points_from_json(course.points) if course is not None else []
    altitude = course_altitude([(point.distance_m, point.elevation_m) for point in points])
    if altitude is not None:
        found = altitude_acclimatization(max_altitude_m=altitude[0], share_above_mid=altitude[1])
        if found is not None:
            items.append(found)

    timing = _timing_advice(db, athlete_profile_id=athlete_profile_id, race=race, today=today)
    if timing is not None:
        items.append(timing)

    # La chaleur ne se prépare que dans le dernier mois : pas d'appel météo avant.
    if days_until <= SHOW_FROM_DAYS:
        position, _ = _position(
            db, athlete_profile_id=athlete_profile_id, race_id=race_id, location_name=race.location or "",
        )
        temperature, forecast = None, False
        if position is not None:
            try:
                if days_until < FORECAST_HORIZON_DAYS:
                    plan = build_race_plan(race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id), today=today)
                    weather = race_forecast(
                        latitude=position[0],
                        longitude=position[1],
                        race_date=race.date,
                        duration_minutes=plan.recommended_time_minutes or race.target_time_minutes,
                        start_time=race.start_time,
                    )
                    if weather is not None:
                        temperature, forecast = weather.get("temperature_max_c"), True
                if temperature is None:
                    climate = race_climate(latitude=position[0], longitude=position[1], race_date=race.date)
                    if climate is not None:
                        temperature = climate.get("temperature_max_c")
            except RaceWeatherError:
                temperature = None
        heat = heat_acclimatization(
            race_date=race.date, today=today, max_temperature_c=temperature, forecast=forecast,
        )
        if heat is not None:
            items.insert(0, heat)

    return {
        "items": [
            {
                "kind": item.kind,
                "level": item.level,
                "title": item.title,
                "summary": item.summary,
                "status": item.status,
                "start_on": item.start_on.isoformat() if item.start_on else None,
                "stop_on": item.stop_on.isoformat() if item.stop_on else None,
                "lines": list(item.lines),
            }
            for item in items
        ]
    }
