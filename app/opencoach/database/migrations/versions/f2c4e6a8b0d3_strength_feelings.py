"""Ressenti de fin de séance de renfo

Revision ID: f2c4e6a8b0d3
Revises: e0a2c4e6f8b1
Create Date: 2026-12-26

Une ligne par séance de renfo terminée en séance guidée et notée (trop facile,
juste bien, trop dur) : le générateur s'en sert pour la séance suivante.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f2c4e6a8b0d3"
down_revision: Union[str, Sequence[str], None] = "e0a2c4e6f8b1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "strength_feelings",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("done_on", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("feeling", sa.String(length=10), nullable=False),
        sa.Column("exercises", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["athlete_profile_id"], ["athlete_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_strength_feelings_athlete_profile_id", "strength_feelings", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_strength_feelings_athlete_profile_id", table_name="strength_feelings")
    op.drop_table("strength_feelings")
