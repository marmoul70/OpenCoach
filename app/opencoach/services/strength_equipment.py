"""Matériel de renfo : tiré du Matériel de l'athlète (objets en service).

Une seule source : un objet des catégories de renfo (`equipment.gear_catalog`)
encore en service = matériel disponible pour le coach. Cocher dans la
Bibliothèque ajoute l'objet au Matériel (son prix se met dans Budget) ;
décocher le range, sans effacer ses dépenses.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteGear
from opencoach.equipment.gear_catalog import GEAR_CATEGORIES, STRENGTH_GEAR
from opencoach.planning.sessions.exercises.catalog import LoadItem, load_item, owned_equipment

# Matériel du catalogue des exercices → catégorie du Matériel.
CATEGORY_OF = {value: key for key, value in STRENGTH_GEAR.items()}


def _rows(db: Session, athlete_profile_id: UUID) -> list[AthleteGear]:
    return list(db.scalars(select(AthleteGear).where(
        AthleteGear.athlete_profile_id == athlete_profile_id,
        AthleteGear.category.in_(list(STRENGTH_GEAR)),
    )))


def owned(db: Session, athlete_profile_id: UUID) -> frozenset[str]:
    """Clés du catalogue des exercices (`band`, `dumbbell`…) possédées et en service."""

    return frozenset(STRENGTH_GEAR[row.category] for row in _rows(db, athlete_profile_id) if row.active)


def loads(db: Session, athlete_profile_id: UUID) -> tuple[LoadItem, ...]:
    """Objets de renfo en service avec leur poids ou leur résistance (le coach dit lequel prendre)."""

    found = (
        load_item(STRENGTH_GEAR[row.category], row.load_kg, row.band_level)
        for row in _rows(db, athlete_profile_id) if row.active
    )
    return tuple(sorted({item for item in found if item is not None}, key=lambda item: (item.kind, item.rank)))


def set_owned(db: Session, athlete_profile_id: UUID, wanted: list[str] | None) -> frozenset[str]:
    """Met le Matériel d'accord avec les cases cochées ; le commit revient à l'appelant."""

    keep = owned_equipment(wanted)
    rows = _rows(db, athlete_profile_id)
    for key, category in CATEGORY_OF.items():
        mine = [row for row in rows if row.category == category]
        active = [row for row in mine if row.active]
        if key in keep and not active:
            stored = sorted(mine, key=lambda row: row.updated_at, reverse=True)
            if stored:
                stored[0].active = True
            else:
                db.add(AthleteGear(athlete_profile_id=athlete_profile_id, category=category, name=GEAR_CATEGORIES[category]))
        elif key not in keep:
            for row in active:
                row.active = False
    db.flush()
    return keep
