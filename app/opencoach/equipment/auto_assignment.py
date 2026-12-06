"""Affectation automatique des nouvelles sorties aux chaussures.

Seules les activités postérieures à la dernière saisie des km d'une
paire (``mileage_reference_at``) lui sont rattachées : les km saisis
couvrent déjà l'historique, on ne les compte pas deux fois.

Une affectation existante (manuelle ou automatique) n'est jamais
modifiée. L'athlète peut toujours changer la paire d'une sortie.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models.activity import Activity as ActivityModel
from opencoach.database.models.activity_equipment_assignment import (
    ActivityEquipmentAssignment,
)
from opencoach.database.models.shoe import Shoe as ShoeModel
from opencoach.database.repositories.sql_activity import SqlActivityRepository
from opencoach.database.repositories.sql_activity_equipment_assignment import (
    SqlActivityEquipmentAssignmentRepository,
)
from opencoach.equipment.mileage_service import EquipmentMileageService
from opencoach.equipment.proposal_service import EquipmentProposalService
from opencoach.models.profile import Shoe

# Une même sortie importée par deux fournisseurs ne compte qu'une fois.
_DUPLICATE_WINDOW = timedelta(minutes=5)


def assign_new_activities_to_shoes(
    db: Session,
    athlete_profile_id: UUID,
) -> int:
    """Rattache les nouvelles sorties à la paire proposée.

    Retourne le nombre d'activités rattachées. Ne committe pas.
    """

    database_shoes = db.scalars(
        select(ShoeModel).where(
            ShoeModel.athlete_profile_id == athlete_profile_id,
            ShoeModel.active.is_(True),
            ShoeModel.mileage_reference_at.is_not(None),
        )
    ).all()
    if not database_shoes:
        return 0

    reference_by_id = {
        shoe.id: _naive(shoe.mileage_reference_at)
        for shoe in database_shoes
    }
    domain_shoes = [_to_domain_shoe(shoe) for shoe in database_shoes]
    oldest_reference = min(reference_by_id.values())

    assigned_starts = [
        _naive(start)
        for start in db.scalars(
            select(ActivityModel.start_at)
            .join(
                ActivityEquipmentAssignment,
                ActivityEquipmentAssignment.activity_id == ActivityModel.id,
            )
            .where(
                ActivityEquipmentAssignment.athlete_profile_id
                == athlete_profile_id,
                ActivityEquipmentAssignment.shoe_id.is_not(None),
            )
        )
    ]
    assigned_ids = select(ActivityEquipmentAssignment.activity_id).where(
        ActivityEquipmentAssignment.athlete_profile_id == athlete_profile_id
    )
    candidates = db.scalars(
        select(ActivityModel)
        .where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.start_at > oldest_reference,
            ActivityModel.id.not_in(assigned_ids),
        )
        .order_by(ActivityModel.start_at)
    ).all()

    proposals = EquipmentProposalService()
    repository = SqlActivityEquipmentAssignmentRepository(db)
    touched: set[str] = set()
    assigned = 0
    for activity in candidates:
        start = _naive(activity.start_at)
        if not activity.distance_m:
            continue
        if any(abs(start - other) <= _DUPLICATE_WINDOW for other in assigned_starts):
            continue
        proposal = proposals.propose_shoe(
            activity=SqlActivityRepository._to_domain(activity),
            shoes=domain_shoes,
        )
        shoe_id = proposal.selected_shoe_id
        if shoe_id is None or start <= reference_by_id[shoe_id]:
            continue
        repository.assign_shoe(
            athlete_profile_id=athlete_profile_id,
            activity_id=activity.id,
            shoe_id=shoe_id,
            distance_km=activity.distance_m / 1000.0,
            assignment_source="automatic",
        )
        assigned_starts.append(start)
        touched.add(shoe_id)
        assigned += 1

    mileage = EquipmentMileageService(db)
    for shoe_id in touched:
        mileage.recalculate_shoe(
            athlete_profile_id=athlete_profile_id,
            shoe_id=shoe_id,
        )
    return assigned


def _naive(value: datetime) -> datetime:
    return value.replace(tzinfo=None) if value.tzinfo else value


def _to_domain_shoe(shoe: ShoeModel) -> Shoe:
    return Shoe(
        id=shoe.id,
        brand=shoe.brand,
        model=shoe.model,
        active=shoe.active,
        category=shoe.category,
        preferred=shoe.preferred,
        distance_km=shoe.distance_km,
        warning_distance_km=shoe.warning_distance_km,
        max_distance_km=shoe.max_distance_km,
    )
