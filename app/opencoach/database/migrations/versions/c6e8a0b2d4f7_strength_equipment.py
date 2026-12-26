"""Matériel de renforcement du profil (séances générées)

Revision ID: c6e8a0b2d4f7
Revises: b4d6f8a0c2e5
Create Date: 2026-12-26
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c6e8a0b2d4f7"
down_revision: Union[str, Sequence[str], None] = "b4d6f8a0c2e5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.add_column(sa.Column("strength_equipment", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("strength_equipment")
