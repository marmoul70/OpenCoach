from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from opencoach.schemas.profile import AthleteProfileSchema
from opencoach.database.repositories import (
    ProfileRepositoryError,
    SqlProfileRepository,
)
from opencoach.database.session import get_db

from opencoach.authentication import (
    get_current_user_id,
)
from opencoach.models import (
    AthleteBody,
    AthleteEquipment,
    AthleteIdentity,
    AthleteLocation,
    AthleteNutrition,
    HeartRateZone,
    HeartRateZones,
    AthletePhysiology,
    AthleteProfile,
    AthleteTraining,
    Bike,
    Shoe,
    Watch,
)
from opencoach.services import ProfileService
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.database.models import (
    Activity as ActivityRecord,
    AthleteProfile as AthleteProfileRecord,
)
from opencoach.physiology.threshold_suggestion import suggest_threshold
from opencoach.schemas.profile import (
    LevelSuggestionApplyRequest,
    LevelSuggestionResponse,
    PaceSuggestionApplyRequest,
    PaceSuggestionResponse,
    ThresholdSuggestionResponse,
)
from opencoach.planning.athlete.level import LEVEL_LABELS, TOLERANCE_LABELS
from opencoach.services.level_suggestion import apply_level_suggestion, load_level_suggestion
from opencoach.services.pace_suggestion import apply_pace_suggestion, load_pace_suggestion
from datetime import date, datetime, timedelta
from sqlalchemy import select


router = APIRouter(
    prefix="/api/profile",
    tags=["profile"],
)

def _raise_profile_storage_unavailable(
    exc: ProfileRepositoryError,
) -> None:
    raise HTTPException(
        status_code=503,
        detail="Le stockage du profil est temporairement indisponible.",
    ) from exc

def get_profile_service(
    user_id: UUID = Depends(
        get_current_user_id,
    ),
    db: Session = Depends(
        get_db,
    ),
) -> ProfileService:
    repository = SqlProfileRepository(
        db,
        user_id,
    )

    return ProfileService(
        repository
    )

def schema_to_domain(
    profile: AthleteProfileSchema,
) -> AthleteProfile:
    return AthleteProfile(
        identity=AthleteIdentity(
            first_name=profile.identity.first_name,
            last_name=profile.identity.last_name,
            birth_date=profile.identity.birth_date,
            gender=profile.identity.gender,
            avatar=profile.identity.avatar,
        ),
        body=AthleteBody(
            height_cm=profile.body.height_cm,
            weight_kg=profile.body.weight_kg,
        ),
        physiology=AthletePhysiology(
            max_heart_rate=profile.physiology.max_heart_rate,
            resting_heart_rate=profile.physiology.resting_heart_rate,
            vma=profile.physiology.vma,
            threshold_heart_rate_1=(
                profile.physiology.threshold_heart_rate_1
            ),
            threshold_heart_rate_2=(
                profile.physiology.threshold_heart_rate_2
            ),
            heart_rate_zones=HeartRateZones(
                z1=(
                    HeartRateZone(
                        max_bpm=(
                            profile.physiology
                            .heart_rate_zones.z1.max_bpm
                        ),
                    )
                    if profile.physiology
                    .heart_rate_zones.z1
                    else None
                ),
                z2=(
                    HeartRateZone(
                        max_bpm=(
                            profile.physiology
                            .heart_rate_zones.z2.max_bpm
                        ),
                    )
                    if profile.physiology
                    .heart_rate_zones.z2
                    else None
                ),
                z3=(
                    HeartRateZone(
                        max_bpm=(
                            profile.physiology
                            .heart_rate_zones.z3.max_bpm
                        ),
                    )
                    if profile.physiology
                    .heart_rate_zones.z3
                    else None
                ),
                z4=(
                    HeartRateZone(
                        max_bpm=(
                            profile.physiology
                            .heart_rate_zones.z4.max_bpm
                        ),
                    )
                    if profile.physiology
                    .heart_rate_zones.z4
                    else None
                ),
                z5=(
                    HeartRateZone(
                        max_bpm=(
                            profile.physiology
                            .heart_rate_zones.z5.max_bpm
                        ),
                    )
                    if profile.physiology
                    .heart_rate_zones.z5
                    else None
                ),
            ),
        ),
        training=AthleteTraining(
            weekly_sessions=profile.training.weekly_sessions,
            weekly_duration_minutes=(
                profile.training.weekly_duration_minutes
            ),
            weekly_distance_km=profile.training.weekly_distance_km,
            available_days=list(profile.training.available_days),
            fatigue_threshold=profile.training.fatigue_threshold,
            experience=profile.training.experience,
            fatigue_tolerance=profile.training.fatigue_tolerance,
            sport_disciplines=list(
                profile.training.sport_disciplines
            ),
        ),
        location=AthleteLocation(
            name=profile.location.name,
            latitude=profile.location.latitude,
            longitude=profile.location.longitude,
        ),
        equipment=AthleteEquipment(
            shoes=[
                Shoe(
                    id=shoe.id,
                    model=shoe.model,
                    brand=shoe.brand,
                    active=shoe.active,
                    category=shoe.category,
                    preferred=shoe.preferred,
                    distance_km=shoe.distance_km,
                    warning_distance_km=shoe.warning_distance_km,
                    max_distance_km=shoe.max_distance_km,
                    size=shoe.size,
                )
                for shoe in profile.equipment.shoes
            ],
            bikes=[
                Bike(
                    id=bike.id,
                    model=bike.model,
                    brand=bike.brand,
                    active=bike.active,
                    category=bike.category,
                    preferred=bike.preferred,
                    distance_km=bike.distance_km,
                    maintenance_distance_km=bike.maintenance_distance_km,
                )
                for bike in profile.equipment.bikes
            ],
            watches=[
                Watch(
                    id=watch.id,
                    model=watch.model,
                    brand=watch.brand,
                    active=watch.active,
                )
                for watch in profile.equipment.watches
            ],
        ),
        nutrition=AthleteNutrition(
            carbohydrates_per_hour=(
                profile.nutrition.carbohydrates_per_hour
            ),
            fluids_per_hour=profile.nutrition.fluids_per_hour,
            sodium_per_hour=profile.nutrition.sodium_per_hour,
        ),
    )


@router.get("")
def get_profile(
    service: ProfileService = Depends(get_profile_service),
) -> AthleteProfile:
    try:
        return service.get_profile()
    except ProfileRepositoryError as exc:
        _raise_profile_storage_unavailable(exc)

@router.put("")
def update_profile(
    profile: AthleteProfileSchema,
    service: ProfileService = Depends(get_profile_service),
) -> AthleteProfile:
    domain_profile = schema_to_domain(profile)

    try:
        return service.update_profile(domain_profile)
    except ProfileRepositoryError as exc:
        _raise_profile_storage_unavailable(exc)


_THRESHOLD_WINDOW_DAYS = 90


@router.get(
    "/threshold-suggestion",
    response_model=ThresholdSuggestionResponse | None,
)
def get_threshold_suggestion(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ThresholdSuggestionResponse | None:
    """Seuil lactique mesuré par la montre, à valider par l'athlète."""

    profile = db.get(AthleteProfileRecord, athlete_profile_id)
    if profile is None:
        return None

    since = datetime.combine(
        date.today() - timedelta(days=_THRESHOLD_WINDOW_DAYS),
        datetime.min.time(),
    )
    measured = db.scalars(
        select(ActivityRecord.lactate_threshold_heart_rate).where(
            ActivityRecord.athlete_profile_id == athlete_profile_id,
            ActivityRecord.start_at >= since,
            ActivityRecord.lactate_threshold_heart_rate.is_not(None),
        )
    ).all()

    suggestion = suggest_threshold(
        measured_thresholds=measured,
        current_threshold_bpm=profile.threshold_heart_rate_2,
        current_zones=profile.heart_rate_zones,
        max_heart_rate=profile.max_heart_rate,
    )
    if suggestion is None:
        return None

    return ThresholdSuggestionResponse(
        lactate_threshold_bpm=suggestion.lactate_threshold_bpm,
        activity_count=suggestion.activity_count,
        current_threshold_bpm=suggestion.current_threshold_bpm,
        current_zone_max_bpm=suggestion.current_zone_max_bpm,
        proposed_zone_max_bpm=suggestion.proposed_zone_max_bpm,
        reason=suggestion.reason,
    )


@router.get("/pace-suggestion", response_model=PaceSuggestionResponse | None)
def get_pace_suggestion(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> PaceSuggestionResponse | None:
    """VMA qui suit l'allure au seuil de la montre, à valider par l'athlète."""

    suggestion = load_pace_suggestion(db, athlete_profile_id)
    if suggestion is None:
        return None
    return PaceSuggestionResponse.model_validate(suggestion, from_attributes=True)


@router.post("/pace-suggestion/apply", status_code=204)
def post_pace_suggestion(
    payload: PaceSuggestionApplyRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    if not apply_pace_suggestion(db, athlete_profile_id, vma_kmh=payload.vma_kmh):
        raise HTTPException(
            status_code=409,
            detail="Cette proposition n'est plus d'actualité. Recharge la page.",
        )


@router.get("/level-suggestion", response_model=LevelSuggestionResponse | None)
def get_level_suggestion(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> LevelSuggestionResponse | None:
    """Niveau ou tolérance à la fatigue qui suit l'athlète, à valider par lui."""

    suggestion = load_level_suggestion(db, athlete_profile_id)
    if suggestion is None:
        return None
    labels = LEVEL_LABELS if suggestion.kind == "level" else TOLERANCE_LABELS
    return LevelSuggestionResponse(
        kind=suggestion.kind,
        current=suggestion.current,
        current_label=labels[suggestion.current],
        proposed=suggestion.proposed,
        proposed_label=labels[suggestion.proposed],
        raised=suggestion.raised,
        reason=suggestion.reason,
        effects=list(suggestion.effects),
    )


@router.post("/level-suggestion/apply", status_code=204)
def post_level_suggestion(
    payload: LevelSuggestionApplyRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    if not apply_level_suggestion(db, athlete_profile_id, kind=payload.kind, proposed=payload.proposed):
        raise HTTPException(
            status_code=409,
            detail="Cette proposition n'est plus d'actualité. Recharge la page.",
        )


@router.get("/estimates")
def get_profile_estimates(
    age: int | None = None,
    max_heart_rate: int | None = None,
    resting_heart_rate: int | None = None,
    race_km: float | None = None,
    race_seconds: int | None = None,
) -> dict:
    """Repères estimés du premier réglage (FC max, seuils, zones, VMA), rien d'enregistré."""

    from opencoach.physiology.profile_estimates import heart_estimate, vma_from_race

    heart = heart_estimate(age=age, max_heart_rate=max_heart_rate, resting_heart_rate=resting_heart_rate)
    vma = vma_from_race(race_km, race_seconds) if race_km and race_seconds else None
    return {
        "heart": None if heart is None else {
            "max_heart_rate": heart.max_heart_rate,
            "max_estimated": heart.max_estimated,
            "threshold_heart_rate_1": heart.threshold_heart_rate_1,
            "threshold_heart_rate_2": heart.threshold_heart_rate_2,
            "zones": heart.zones,
        },
        "vma": vma,
    }
