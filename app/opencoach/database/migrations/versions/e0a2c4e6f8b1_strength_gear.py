"""Matériel de renfo rangé dans le Matériel

Revision ID: e0a2c4e6f8b1
Revises: d8f0a2b4c6e9
Create Date: 2026-12-26

Données seulement : les cases cochées dans « Ton matériel » (colonne
``athlete_profiles.strength_equipment``) deviennent des objets du Matériel.
La colonne reste, elle n'est plus lue.
"""

import json
from datetime import datetime, timezone
from typing import Sequence, Union
from uuid import uuid4

from alembic import op
import sqlalchemy as sa


revision: str = "e0a2c4e6f8b1"
down_revision: Union[str, Sequence[str], None] = "d8f0a2b4c6e9"
branch_labels = None
depends_on = None

_GEAR = {
    "band": ("strength_band", "Élastique de renfo"),
    "dumbbell": ("dumbbell", "Haltères"),
    "kettlebell": ("kettlebell", "Kettlebell"),
    "bar": ("pullup_bar", "Barre de traction"),
    "gym": ("gym_membership", "Abonnement salle de sport"),
}


def upgrade() -> None:
    bind = op.get_bind()
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    profiles = bind.execute(sa.text(
        "SELECT id, strength_equipment FROM athlete_profiles WHERE strength_equipment IS NOT NULL"
    )).fetchall()
    for profile_id, raw in profiles:
        values = json.loads(raw) if isinstance(raw, str) else raw
        for key in values or []:
            if key not in _GEAR:
                continue
            category, name = _GEAR[key]
            exists = bind.execute(sa.text(
                "SELECT 1 FROM athlete_gear WHERE athlete_profile_id = :p AND category = :c AND active = 1"
            ), {"p": profile_id, "c": category}).first()
            if exists:
                continue
            bind.execute(sa.text(
                "INSERT INTO athlete_gear (id, athlete_profile_id, category, name, active, created_at, updated_at)"
                " VALUES (:id, :p, :c, :n, 1, :t, :t)"
            ), {"id": uuid4().hex, "p": profile_id, "c": category, "n": name, "t": now})


def downgrade() -> None:
    pass
