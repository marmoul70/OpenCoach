from dataclasses import asdict
from datetime import date, timedelta
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
)
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.feeling_load import FeelingLoadDay, feeling_load_attention, feeling_load_insight
from opencoach.database.repositories import (
    ActivityRepositoryError,
    SqlActivityRepository,
    SqlTrainingSessionRepository,
    TrainingSessionRepositoryError,
)
from opencoach.database.session import get_db
from opencoach.schemas.training_stats import (
    BestEffortsResponse,
    LoadMonitoringResponse,
    RegularityDayResponse,
    RegularityResponse,
    TotalsResponse,
    YearBestResponse,
    FitnessPointResponse,
    TrainingStatsResponse,
    TrainingTrendsResponse,
    TrendWeekResponse,
)
from opencoach.services.training_trends import build_training_trends
from opencoach.services.best_efforts import year_best_efforts
from opencoach.training.regularity import build_regularity
from opencoach.database.repositories.sql_daily_checkin import SqlDailyCheckInRepository
from opencoach.coaching.endurance import summarize_endurance
from opencoach.coaching.recovery_heart_rate import summarize_recovery, usable
from opencoach.schemas.training_stats import (
    EnduranceOutingResponse,
    EnduranceResponse,
    RecoveryHeartRatePoint,
    RecoveryHeartRateResponse,
    FeelingLoadDayResponse,
    FeelingLoadResponse,
)
from opencoach.services.endurance import load_endurance_outings, refresh_endurance
from opencoach.services.recovery_heart_rate import load_recovery_readings
from opencoach.training import (
    DailyTrainingLoadService,
    TrainingStatsService,
)


router = APIRouter(
    prefix="/api/training-stats",
    tags=["training"],
)


def get_training_stats_service(
    db: Session = Depends(get_db),
) -> TrainingStatsService:
    """Construit le service de statistiques d'entraînement."""

    return TrainingStatsService(
        activity_repository=(
            SqlActivityRepository(db)
        ),
        training_session_repository=(
            SqlTrainingSessionRepository(db)
        ),
    )


@router.get(
    "",
    response_model=TrainingStatsResponse,
)
def get_training_stats(
    start: date = Query(...),
    end: date = Query(...),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    service: TrainingStatsService = Depends(
        get_training_stats_service,
    ),
) -> TrainingStatsResponse:
    """Retourne les statistiques réellement effectuées."""

    try:
        stats = service.calculate(
            athlete_profile_id,
            start,
            end,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except (
        ActivityRepositoryError,
        TrainingSessionRepositoryError,
    ) as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de calculer "
                "les statistiques d'entraînement."
            ),
        ) from exc

    return TrainingStatsResponse(
        start_date=stats.start_date,
        end_date=stats.end_date,
        activities_count=(
            stats.activities_count
        ),
        manual_sessions_count=(
            stats.manual_sessions_count
        ),
        sessions_count=(
            stats.sessions_count
        ),
        total_duration_minutes=(
            stats.total_duration_minutes
        ),
        total_distance_km=(
            stats.total_distance_km
        ),
        total_elevation_gain_m=(
            stats.total_elevation_gain_m
        ),
        measured_load=(
            stats.measured_load
        ),
        estimated_load=(
            stats.estimated_load
        ),
        total_load=(
            stats.total_load
        ),
    )


@router.get(
    "/trends",
    response_model=TrainingTrendsResponse,
)
def get_training_trends(
    weeks: int = Query(default=26, ge=8, le=520),
    all_history: bool = Query(default=False, alias="all"),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> TrainingTrendsResponse:
    """Tendances semaine par semaine (8 semaines à 10 ans, ou tout l'historique)."""

    if all_history:
        weeks = _weeks_since_first_activity(db, athlete_profile_id, date.today())
    trends = build_training_trends(
        db,
        athlete_profile_id=athlete_profile_id,
        today=date.today(),
        weeks=weeks,
    )
    return TrainingTrendsResponse(
        weeks=[
            TrendWeekResponse(**asdict(week))
            for week in trends.weeks
        ],
        fitness=[
            FitnessPointResponse(**asdict(point))
            for point in trends.fitness
        ],
        reference_hr=trends.reference_hr,
        summary=list(trends.summary),
    )


@router.get(
    "/feeling-load",
    response_model=FeelingLoadResponse,
)
def get_feeling_load(
    days: int = Query(default=56, ge=14, le=90),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> FeelingLoadResponse:
    """Charge et notes du check-in jour par jour, avec la remarque du coach."""

    loads = DailyTrainingLoadService(
        activity_repository=SqlActivityRepository(db),
        training_session_repository=SqlTrainingSessionRepository(db),
    )
    today = date.today()
    checkins = SqlDailyCheckInRepository(db).list_between(athlete_profile_id, today - timedelta(days=days - 1), today)
    daily_loads = loads.calculate_range(athlete_profile_id, today - timedelta(days=days - 1), today)
    series: list[FeelingLoadDay] = []
    for daily in daily_loads:
        day = daily.date
        checkin = checkins.get(day)
        series.append(
            FeelingLoadDay(
                day=day,
                load=daily.total_load,
                energy=checkin.energy_rating if checkin else None,
                wellness=checkin.pain_wellness_rating if checkin else None,
            )
        )
    return FeelingLoadResponse(
        days=[FeelingLoadDayResponse(**asdict(day)) for day in series],
        insight=feeling_load_insight(series),
        attention=feeling_load_attention(series),
    )


@router.get(
    "/totals",
    response_model=TotalsResponse,
)
def get_totals(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> TotalsResponse:
    """Depuis le début : sorties (sans doublon entre fournisseurs), kilomètres, courses courues."""

    from sqlalchemy import func, select

    from opencoach.database.models.race import Race

    activities = SqlActivityRepository(db).list_activities(athlete_profile_id)
    distance = sum((activity.distance_m or 0) for activity in activities) / 1000
    races = db.scalar(
        select(func.count(Race.id)).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status.in_(("completed", "abandoned")),
        )
    ) or 0
    first = min((activity.start_at for activity in activities if activity.start_at), default=None)
    return TotalsResponse(
        activities=len(activities),
        distance_km=round(distance, 1),
        races=int(races),
        first_activity=first.date().isoformat() if first else None,
    )


@router.get("/climb-efficiency")
def get_climb_efficiency(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> dict:
    """Ta montée : vitesse de montée prévue selon la pente et le cœur, et son évolution."""

    from opencoach.services.climb_efficiency import load_climb_efficiency

    result = load_climb_efficiency(db, athlete_profile_id=athlete_profile_id)
    if result is None:
        return {"available": False}
    return {
        "available": True,
        "outings": result.outings,
        "segments": result.segments,
        "forecasts": [
            {
                "grade_percent": item.grade_percent,
                "zone": item.zone,
                "heart_rate": item.heart_rate,
                "vertical_m_per_hour": item.vertical_m_per_hour,
            }
            for item in result.forecasts
        ],
        "trend": result.trend,
        "change_percent": result.change_percent,
        "recent_outings": result.recent_outings,
        "message": result.message,
    }


@router.get(
    "/regularity",
    response_model=RegularityResponse,
)
def get_regularity(
    weeks: int = Query(default=16, ge=4, le=52),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> RegularityResponse:
    """Une case par jour (lundi de la première semaine à aujourd'hui) et série en cours."""

    loads = DailyTrainingLoadService(
        activity_repository=SqlActivityRepository(db),
        training_session_repository=SqlTrainingSessionRepository(db),
    )
    today = date.today()
    start = today - timedelta(days=today.weekday() + 7 * (weeks - 1))
    daily = loads.calculate_range(athlete_profile_id, start, today)
    result = build_regularity([(item.date, item.total_load) for item in daily], today=today)
    return RegularityResponse(
        days=[RegularityDayResponse(**asdict(item)) for item in result.days],
        streak_weeks=result.streak_weeks,
        active_days=result.active_days,
    )


@router.get(
    "/load-monitoring",
    response_model=LoadMonitoringResponse,
)
def get_load_monitoring(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> LoadMonitoringResponse:
    """ACWR (ATL / CTL) et monotonie de la charge des 7 derniers jours."""

    from opencoach.coaching.personal_advice_context import latest_form
    from opencoach.training.load_monitoring import assess_load

    today = date.today()
    ctl, atl = latest_form(db, athlete_profile_id, today)
    loads = DailyTrainingLoadService(
        activity_repository=SqlActivityRepository(db),
        training_session_repository=SqlTrainingSessionRepository(db),
    )
    daily = loads.calculate_range(athlete_profile_id, today - timedelta(days=6), today)
    result = assess_load(
        atl=atl,
        ctl=ctl,
        last_7_daily_loads=[float(item.total_load or 0.0) for item in daily],
    )
    return LoadMonitoringResponse(**asdict(result), ctl=ctl, atl=atl)


@router.get(
    "/best-efforts",
    response_model=BestEffortsResponse,
)
def get_best_efforts(
    year: int | None = Query(default=None, ge=2000, le=2100),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> BestEffortsResponse:
    """Meilleurs temps de l'année en course à pied, avec leur progression mois par mois."""

    today = date.today()
    chosen = year or today.year
    efforts = year_best_efforts(db, athlete_profile_id, year=chosen, today=today)
    return BestEffortsResponse(
        year=chosen,
        efforts=[YearBestResponse(**{**asdict(item), "monthly": list(item.monthly)}) for item in efforts],
    )


@router.get(
    "/endurance",
    response_model=EnduranceResponse,
)
def get_endurance(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> EnduranceResponse:
    """Tenue sur la durée, sortie longue après sortie longue."""

    refresh_endurance(db, athlete_profile_id)
    today = date.today()
    outings = load_endurance_outings(db, athlete_profile_id, today=today)
    summary = summarize_endurance(outings, today=today)
    return EnduranceResponse(
        outings=[
            EnduranceOutingResponse(
                day=item.day,
                minutes=item.minutes,
                drift_percent=item.drift_percent,
                temperature_c=item.temperature_c,
                hot=item.hot,
            )
            for item in outings
        ],
        recent_percent=summary.recent_percent if summary else None,
        previous_percent=summary.previous_percent if summary else None,
        message=summary.message if summary else None,
        attention=bool(summary and (summary.level == "fragile" or summary.change == "worse")),
    )


@router.get(
    "/recovery-heart-rate",
    response_model=RecoveryHeartRateResponse,
)
def get_recovery_heart_rate(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(get_db),
) -> RecoveryHeartRateResponse:
    """Baisse de FC dans les deux minutes après l'arrêt, sortie après sortie."""

    today = date.today()
    readings = usable(load_recovery_readings(db, athlete_profile_id, today=today))
    summary = summarize_recovery(readings, today=today)
    return RecoveryHeartRateResponse(
        readings=[
            RecoveryHeartRatePoint(
                day=item.day,
                start_bpm=item.start_bpm,
                two_min_bpm=item.two_min_bpm,
                drop_bpm=item.drop_bpm,
            )
            for item in readings
        ],
        recent_drop=summary.recent_drop if summary else None,
        usual_drop=summary.usual_drop if summary else None,
        trend=summary.trend if summary else None,
        message=summary.message if summary else None,
    )


def _weeks_since_first_activity(db: Session, athlete_profile_id: UUID, today: date) -> int:
    """Nombre de semaines depuis la première sortie (entre 8 et 520)."""
    from sqlalchemy import func, select

    from opencoach.database.models import Activity as ActivityModel

    first = db.scalar(
        select(func.min(ActivityModel.start_at)).where(
            ActivityModel.athlete_profile_id == athlete_profile_id
        )
    )
    if first is None:
        return 26
    return max(8, min(520, (today - first.date()).days // 7 + 1))


@router.get("/predictions")
def get_race_predictions(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Temps prédits par la montre jour par jour (5 km, 10 km, semi, marathon)."""
    from datetime import datetime

    from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE
    from opencoach.services.race_predictions import race_predictions

    data = race_predictions(db, athlete_profile_id, today=datetime.now(ATHLETE_TIMEZONE).date())
    return {
        "points": [{**point, "day": point["day"].isoformat()} for point in data["points"]],
        "message": data["message"],
    }


@router.get("/coros-records")
def get_coros_records(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Records de course gardés par la montre COROS."""
    from opencoach.services.coros_records import coros_records

    return coros_records(db, athlete_profile_id)


@router.get("/sleep-regularity")
def get_sleep_regularity(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict | None:
    """Horaires de coucher et de lever des 14 dernières nuits, et leur régularité."""
    from datetime import datetime

    from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE
    from opencoach.services.sleep_regularity import load_sleep_regularity

    return load_sleep_regularity(db, athlete_profile_id, today=datetime.now(ATHLETE_TIMEZONE).date())


@router.get("/sleep-stages")
def get_sleep_stages(
    day: date,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict | None:
    """Phases de la nuit qui finit ce jour-là (jour du réveil), lues chez COROS."""
    from datetime import datetime

    from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE
    from opencoach.services.sleep_stages import sleep_stages

    today = datetime.now(ATHLETE_TIMEZONE).date()
    if day > today or (today - day).days > 31:
        return None
    return sleep_stages(db, athlete_profile_id, day, today=today)
