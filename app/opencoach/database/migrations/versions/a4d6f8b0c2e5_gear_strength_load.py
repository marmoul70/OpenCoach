"""Poids et résistance du matériel de renfo

Revision ID: a4d6f8b0c2e5
Revises: f2c4e6a8b0d3
Create Date: 2026-12-26

Poids d'un haltère ou d'une kettlebell, résistance d'un élastique : le coach
dit lequel prendre selon l'exercice et l'objectif de la séance.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a4d6f8b0c2e5"
down_revision: Union[str, Sequence[str], None] = "f2c4e6a8b0d3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_gear") as batch:
        batch.add_column(sa.Column("load_kg", sa.Float(), nullable=True))
        batch.add_column(sa.Column("band_level", sa.String(length=12), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_gear") as batch:
        batch.drop_column("band_level")
        batch.drop_column("load_kg")
