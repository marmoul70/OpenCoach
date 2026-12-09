"""matériel de l'athlète (bâtons, sac, frontale…)

Page Matériel : tout ce que l'athlète possède en plus des chaussures,
vélos et montres ; sert à la liste du matériel conseillé pour une course.

Revision ID: e8a0c2d4f6b1
Revises: d4f6b8c0e2a7
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e8a0c2d4f6b1"
down_revision: Union[str, Sequence[str], None] = "d4f6b8c0e2a7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "athlete_gear",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("brand", sa.String(length=80), nullable=True),
        sa.Column("notes", sa.String(length=300), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_athlete_gear_athlete_profile_id", "athlete_gear", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_athlete_gear_athlete_profile_id", table_name="athlete_gear")
    op.drop_table("athlete_gear")
