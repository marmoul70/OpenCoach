"""Chargement du contexte athlète utilisé par les conseils personnalisés.

Toutes les requêtes sont filtrées par ``athlete_profile_id``. La météo est
facultative : une erreur réseau ne bloque jamais la fiche de séance.
"""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from datetime import date, datetime, timedelta
from statistics import mean
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.services.weather_position import weather_position
from opencoach.coaching.personal_advice import (
    AthleteAdviceContext,
    CheckinSummary,
    EasyPaceReference,
    RaceSummary,
    ShoeSummary,
    StockedProduct,
    WeatherSummary,
)
from opencoach.database.models import (
    Activity,
    ActivityEquipmentAssignment,
    AthleteProfile,
    DailyCheckIn,
    NutritionProduct,
    Race,
    Shoe,
    TrainingSession,
    WellnessDaily,
)
from opencoach.coaching.recurring_pain import WINDOW_DAYS, DoneSession, PainSignal, RecurringPain, find_recurring_pain
from opencoach.planning.athlete.level import fatigue_alert
from opencoach.services.endurance import load_endurance_summary
from opencoach.services.recovery_heart_rate import load_recovery_summary
from opencoach.services.nutrition_stock import stock_by_product
from opencoach.weather.models import WeatherForecast


# Activités de course sur route, quels que soient le fournisseur et la langue.
ROAD_RUNNING_SPORT_TYPES = frozenset({"Run", "Course extérieure"})

_EASY_PACE_WINDOW_DAYS = 42
_EASY_PACE_MAX_ACTIVITIES = 6
_EASY_PACE_MIN_ACTIVITIES = 3
_EASY_PACE_MIN_DISTANCE_M = 5000
_WEATHER_HORIZON_DAYS = 6
_WEATHER_CACHE_SECONDS = 1800

ForecastProvider = Callable[[float, float], WeatherForecast]

_weather_cache: dict[tuple[float, float, date], tuple[float, WeatherForecast]] = {}
_weather_lock = threading.Lock()


def load_personal_advice_context(
    db: Session,
    *,
    athlete_profile_id: UUID,
    session_date: date,
    today: date,
    forecast_provider: ForecastProvider | None = None,
    chosen_shoe_id: str | None = None,
) -> AthleteAdviceContext:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return AthleteAdviceContext()

    ctl, atl = _latest_form(db, athlete_profile_id, today)
    return AthleteAdviceContext(
        age_years=_age(profile.birth_date, today),
        weight_kg=profile.weight_kg,
        vma_kmh=profile.vma,
        carbohydrates_per_hour=profile.carbohydrates_per_hour,
        fluids_per_hour=profile.fluids_per_hour,
        sodium_per_hour=profile.sodium_per_hour,
        next_race=_next_race(db, athlete_profile_id, session_date),
        shoes=_shoes(db, athlete_profile_id),
        latest_checkin=_latest_checkin(db, athlete_profile_id, today),
        fitness_ctl=ctl,
        fatigue_atl=atl,
        easy_pace=_easy_pace(db, profile, today),
        weather=_weather(
            profile,
            session_date=session_date,
            today=today,
            forecast_provider=forecast_provider,
        ),
        endurance=load_endurance_summary(db, athlete_profile_id, today=today),
        recovery_heart_rate=load_recovery_summary(db, athlete_profile_id, today=today),
        stocked_products=_stocked_products(db, athlete_profile_id),
        fueled_long_runs=_fueled_long_runs(db, athlete_profile_id, session_date),
        coros_recovery_percent=_coros_recovery(db, athlete_profile_id),
        recovery_minimum=fatigue_alert(profile.fatigue_tolerance).recovery_minimum,
        recurring_pain=load_recurring_pain(db, athlete_profile_id, today),
        chosen_shoe_id=chosen_shoe_id,
    )


def load_recurring_pain(db: Session, athlete_profile_id: UUID, today: date) -> tuple[RecurringPain, ...]:
    """Gênes signalées plusieurs fois dans le Ressenti des trois dernières semaines."""

    start = today - timedelta(days=WINDOW_DAYS)
    signals = [
        PainSignal(day=checkin.date, area=str(item.get("area", "")), side=str(item.get("side", "")))
        for checkin in db.scalars(
            select(DailyCheckIn).where(
                DailyCheckIn.athlete_profile_id == athlete_profile_id,
                DailyCheckIn.date >= start,
                DailyCheckIn.date <= today,
            )
        )
        for item in (checkin.pain_locations or [])
        if isinstance(item, dict)
    ]
    if not signals:
        return ()
    sessions = [
        DoneSession(day=row.date, type=row.type)
        for row in db.scalars(
            select(TrainingSession).where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.date >= start - timedelta(days=1),
                TrainingSession.date <= today,
                TrainingSession.status == "completed",
            )
        )
    ]
    return tuple(find_recurring_pain(signals, sessions, today=today))


def _coros_recovery(db: Session, athlete_profile_id: UUID) -> float | None:
    from opencoach.services.device_status import recovery_percent

    try:
        return recovery_percent(db, athlete_profile_id)
    except Exception:  # noqa: BLE001 - conseil sans la montre
        return None


# Une sortie d'au moins 1 h 50 compte pour l'entraînement de l'estomac.
_FUELED_RUN_SECONDS = 110 * 60
_FUELED_RUN_WINDOW_DAYS = 70


def _fueled_long_runs(db: Session, athlete_profile_id: UUID, session_date: date) -> int:
    """Longues sorties à pied des 10 dernières semaines (sans doublon)."""

    from opencoach.database.repositories import SqlActivityRepository

    activities = SqlActivityRepository(db).list_activities_between(
        athlete_profile_id,
        session_date - timedelta(days=_FUELED_RUN_WINDOW_DAYS),
        session_date - timedelta(days=1),
    )
    return sum(
        1 for activity in activities
        if (activity.moving_time_seconds or 0) >= _FUELED_RUN_SECONDS
        and any(hint in (activity.sport_type or "").lower() for hint in ("run", "course", "trail"))
    )


def _stocked_products(
    db: Session,
    athlete_profile_id: UUID,
) -> tuple[StockedProduct, ...]:
    """Produits comptés dont il reste au moins une portion."""

    stock = stock_by_product(db, athlete_profile_id)
    products = db.scalars(
        select(NutritionProduct)
        .where(
            NutritionProduct.athlete_profile_id == athlete_profile_id,
            NutritionProduct.active.is_(True),
        )
        .order_by(NutritionProduct.name)
    )
    return tuple(
        StockedProduct(
            kind=product.kind,
            name=product.name,
            carbohydrates_g=product.carbohydrates_g,
            servings=stock[str(product.id)],
            caffeine_mg=product.caffeine_mg,
        )
        for product in products
        if stock.get(str(product.id), 0) >= 1
    )


def _age(birth_date: date | None, today: date) -> int | None:
    if birth_date is None:
        return None
    return today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )


def _next_race(
    db: Session,
    athlete_profile_id: UUID,
    session_date: date,
) -> RaceSummary | None:
    race = db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date >= session_date,
            Race.status == "planned",
        )
        .order_by(Race.date)
        .limit(1)
    ).first()
    if race is None:
        return None
    return RaceSummary(
        name=race.name,
        date=race.date,
        priority=str(race.priority or ""),
        distance_km=race.distance_km,
        elevation_gain_m=race.elevation_gain_m,
        target_time_minutes=race.target_time_minutes,
        start_time=race.start_time,
    )


def _shoes(db: Session, athlete_profile_id: UUID) -> tuple[ShoeSummary, ...]:
    shoes = db.scalars(
        select(Shoe).where(
            Shoe.athlete_profile_id == athlete_profile_id,
            Shoe.active.is_(True),
        )
    ).all()
    last_used = dict(
        db.execute(
            select(ActivityEquipmentAssignment.shoe_id, func.max(Activity.start_at))
            .join(Activity, Activity.id == ActivityEquipmentAssignment.activity_id)
            .where(
                ActivityEquipmentAssignment.athlete_profile_id == athlete_profile_id,
                ActivityEquipmentAssignment.shoe_id.is_not(None),
            )
            .group_by(ActivityEquipmentAssignment.shoe_id)
        ).all()
    )
    return tuple(
        ShoeSummary(
            label=f"{shoe.brand} {shoe.model}".strip(),
            category=str(shoe.category or ""),
            preferred=bool(shoe.preferred),
            distance_km=float(shoe.distance_km or 0),
            warning_distance_km=shoe.warning_distance_km,
            id=str(shoe.id),
            last_used_on=last_used[shoe.id].date() if last_used.get(shoe.id) else None,
        )
        for shoe in shoes
    )


def load_trail_shoe_label(
    db: Session,
    *,
    athlete_profile_id: UUID,
) -> str | None:
    """Chaussure de trail à privilégier (préférée, puis la moins usée)."""

    trail = [
        shoe
        for shoe in _shoes(db, athlete_profile_id)
        if shoe.category == "trail"
    ]
    if not trail:
        return None
    trail.sort(key=lambda shoe: (not shoe.preferred, shoe.distance_km))
    return trail[0].label


def _latest_checkin(
    db: Session,
    athlete_profile_id: UUID,
    today: date,
) -> CheckinSummary | None:
    checkin = db.scalars(
        select(DailyCheckIn)
        .where(
            DailyCheckIn.athlete_profile_id == athlete_profile_id,
            DailyCheckIn.date <= today,
        )
        .order_by(DailyCheckIn.date.desc())
        .limit(1)
    ).first()
    if checkin is None:
        return None
    return CheckinSummary(
        date=checkin.date,
        energy_rating=checkin.energy_rating,
        pain_wellness_rating=checkin.pain_wellness_rating,
        illness=bool(checkin.illness),
    )


def _latest_form(
    db: Session,
    athlete_profile_id: UUID,
    today: date,
) -> tuple[float | None, float | None]:
    """CTL/ATL les plus récentes, COROS d'abord (Intervals peut être figé)."""

    rows = db.scalars(
        select(WellnessDaily)
        .where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.date <= today,
            WellnessDaily.date >= today - timedelta(days=3),
            WellnessDaily.fitness_ctl.is_not(None),
            WellnessDaily.fatigue_atl.is_not(None),
        )
        .order_by(WellnessDaily.date.desc())
    ).all()
    if not rows:
        return None, None
    rows = sorted(
        rows,
        key=lambda row: (row.provider != "coros", -row.date.toordinal()),
    )
    return rows[0].fitness_ctl, rows[0].fatigue_atl


def _easy_pace(
    db: Session,
    profile: AthleteProfile,
    today: date,
) -> EasyPaceReference | None:
    zone_max = _zone_two_max(profile)
    if zone_max is None:
        return None

    since = datetime.combine(
        today - timedelta(days=_EASY_PACE_WINDOW_DAYS),
        datetime.min.time(),
    )
    activities = db.scalars(
        select(Activity)
        .where(
            Activity.athlete_profile_id == profile.id,
            Activity.sport_type.in_(ROAD_RUNNING_SPORT_TYPES),
            Activity.start_at >= since,
            Activity.distance_m >= _EASY_PACE_MIN_DISTANCE_M,
            Activity.moving_time_seconds > 0,
            Activity.average_heart_rate.is_not(None),
            Activity.average_heart_rate <= zone_max,
        )
        .order_by(Activity.start_at.desc())
    ).all()

    # Une même sortie peut venir de deux fournisseurs : une par minute.
    seen: set[datetime] = set()
    samples: list[tuple[float, float]] = []
    for activity in activities:
        key = activity.start_at.replace(second=0, microsecond=0)
        if key in seen:
            continue
        seen.add(key)
        pace = activity.moving_time_seconds / (activity.distance_m / 1000)
        samples.append((pace, float(activity.average_heart_rate)))
        if len(samples) == _EASY_PACE_MAX_ACTIVITIES:
            break

    if len(samples) < _EASY_PACE_MIN_ACTIVITIES:
        return None

    paces = sorted(pace for pace, _ in samples)
    # Au-delà de 3 sorties, on écarte la plus rapide et la plus lente.
    if len(paces) > 3:
        paces = paces[1:-1]
    return EasyPaceReference(
        fastest_seconds_per_km=paces[0],
        slowest_seconds_per_km=paces[-1],
        average_heart_rate=mean(heart_rate for _, heart_rate in samples),
        activity_count=len(samples),
    )


def _zone_two_max(profile: AthleteProfile) -> float | None:
    zones = profile.heart_rate_zones
    if isinstance(zones, dict):
        zone = zones.get("z2")
        if isinstance(zone, dict) and isinstance(zone.get("max_bpm"), (int, float)):
            return float(zone["max_bpm"])
    return None


def _weather(
    profile: AthleteProfile,
    *,
    session_date: date,
    today: date,
    forecast_provider: ForecastProvider | None,
) -> WeatherSummary | None:
    position = weather_position(profile)
    if (
        position is None
        or not 0 <= (session_date - today).days <= _WEATHER_HORIZON_DAYS
    ):
        return None

    forecast = _cached_forecast(
        latitude=round(position[0], 2),
        longitude=round(position[1], 2),
        today=today,
        forecast_provider=forecast_provider or _default_forecast,
    )
    if forecast is None:
        return None
    return summarize_day_weather(forecast, session_date)


def summarize_day_weather(
    forecast: WeatherForecast,
    target_date: date,
) -> WeatherSummary | None:
    """Résume la météo de la journée, entre 6 h et 21 h."""

    hours = [
        hour
        for hour in forecast.hourly
        if hour.time.date() == target_date and 6 <= hour.time.hour <= 21
    ]
    if not hours:
        return None
    return WeatherSummary(
        min_temperature_c=min(hour.temperature for hour in hours),
        max_temperature_c=max(hour.temperature for hour in hours),
        max_precipitation_probability=max(
            hour.precipitation_probability for hour in hours
        ),
        total_precipitation_mm=sum(hour.precipitation for hour in hours),
        max_wind_kmh=max(hour.wind_speed for hour in hours),
    )


def _cached_forecast(
    *,
    latitude: float,
    longitude: float,
    today: date,
    forecast_provider: ForecastProvider,
) -> WeatherForecast | None:
    key = (latitude, longitude, today)
    now = time.monotonic()
    with _weather_lock:
        cached = _weather_cache.get(key)
        if cached is not None and now - cached[0] < _WEATHER_CACHE_SECONDS:
            return cached[1]
    try:
        forecast = forecast_provider(latitude, longitude)
    except Exception:
        # La météo est un bonus : la fiche reste disponible sans elle.
        return None
    with _weather_lock:
        if len(_weather_cache) > 32:
            _weather_cache.clear()
        _weather_cache[key] = (now, forecast)
    return forecast


def _default_forecast(latitude: float, longitude: float) -> WeatherForecast:
    from opencoach.integrations.open_meteo.client import OpenMeteoClient

    return OpenMeteoClient(timeout_seconds=4.0).fetch_forecast(
        latitude=latitude,
        longitude=longitude,
        forecast_days=_WEATHER_HORIZON_DAYS + 1,
    )


def latest_form(db: Session, athlete_profile_id, today: date) -> tuple[float | None, float | None]:
    """CTL/ATL les plus récentes (COROS d'abord)."""

    return _latest_form(db, athlete_profile_id, today)
