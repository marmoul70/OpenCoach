"""Menu des 48 h avant une course."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from opencoach.api.race_answers import RaceMealsAnswer, RaceSleepAnswer
from opencoach.api.race_courses import load_race
from opencoach.api.races import get_race_repository, race_plan_input
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile
from opencoach.database.repositories import SqlRaceRepository
from opencoach.database.session import get_db
from opencoach.planning.race_meals import RaceMealsInput, build_race_meals
from opencoach.planning.race_plan import build_race_plan

router = APIRouter(prefix="/api/races", tags=["races"])


@router.get("/{race_id}/meals")
def get_race_meals(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceMealsAnswer:
    """Repas simples de l'avant-veille au départ, à l'heure de la course."""

    race = load_race(repository, athlete_profile_id, race_id)
    profile = db.get(AthleteProfile, athlete_profile_id)
    plan = build_race_plan(
        race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id),
        today=date.today(),
    )
    menu = build_race_meals(RaceMealsInput(
        race_date=race.date,
        start_time=race.start_time,
        weight_kg=profile.weight_kg if profile else None,
        duration_minutes=plan.recommended_time_minutes or race.target_time_minutes,
        km_effort=plan.km_effort,
    ))
    return {
        "days_until": plan.days_until,
        "start_assumed": menu.start_assumed,
        "weight_assumed": menu.weight_assumed,
        "summary": menu.summary,
        "notes": list(menu.notes),
        "days": [
            {
                "date": day.date.isoformat(),
                "label": day.label,
                "advice": day.advice,
                "meals": [
                    {
                        "time": meal.at.strftime("%H:%M"),
                        "title": meal.title,
                        "foods": list(meal.foods),
                        "tip": meal.tip,
                        "swap": meal.swap,
                        "last_meal": meal.last_meal,
                    }
                    for meal in day.meals
                ],
            }
            for day in menu.days
        ],
    }


@router.get("/{race_id}/sleep")
def get_race_sleep(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceSleepAnswer:
    """Sommeil des trois dernières nuits avant la course, conseillé puis mesuré."""
    from datetime import time, timedelta

    from sqlalchemy import select

    from opencoach.database.models import WellnessDaily
    from opencoach.planning.race_sleep import build_sleep_plan

    race = load_race(repository, athlete_profile_id, race_id)
    profile = db.get(AthleteProfile, athlete_profile_id)
    plan = build_race_plan(race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id), today=date.today())
    menu = build_race_meals(RaceMealsInput(
        race_date=race.date, start_time=race.start_time, weight_kg=profile.weight_kg if profile else None,
        duration_minutes=plan.recommended_time_minutes or race.target_time_minutes, km_effort=plan.km_effort,
    ))
    race_day = [meal for day in menu.days if day.date == race.date for meal in day.meals]
    first_meal = race_day[0].at.time() if race_day and race_day[0].at.date() == race.date else None

    # Une nuit par matin : la mesure la plus longue si deux fournisseurs l'ont.
    since = min(date.today(), race.date) - timedelta(days=30)
    nights: dict[date, tuple[int | None, float | None]] = {}
    for day, seconds, score in db.execute(
        select(WellnessDaily.date, WellnessDaily.sleep_seconds, WellnessDaily.sleep_score).where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.date >= since, WellnessDaily.date <= race.date,
            WellnessDaily.sleep_seconds.is_not(None),
        )
    ):
        if day not in nights or (seconds or 0) > (nights[day][0] or 0):
            nights[day] = (seconds, score)
    recent = [seconds for day, (seconds, _) in nights.items() if day < race.date - timedelta(days=2) and seconds]
    sleep = build_sleep_plan(
        race_date=race.date, start=race.start_time or time(8, 0), first_meal=first_meal,
        recent_seconds=recent, measured=nights,
    )
    return {
        "usual_minutes": sleep.usual_minutes,
        "usual_measured": sleep.usual_measured,
        "wake_at": sleep.wake_at.strftime("%H:%M"),
        "nights": [
            {
                "morning": night.morning.isoformat(), "label": night.label, "target_minutes": night.target_minutes,
                "advice": night.advice, "bedtime": night.bedtime.strftime("%H:%M") if night.bedtime else None,
                "measured_minutes": night.measured_minutes, "score": night.score,
            }
            for night in sleep.nights
        ],
    }
