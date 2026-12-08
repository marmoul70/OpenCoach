"""parcours GPX des courses

Trace rééchantillonnée et points de passage importés depuis un fichier
GPX, une ligne par course.

Revision ID: c5e1a7d3f294
Revises: b8e2f4a6c913
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c5e1a7d3f294"
down_revision: Union[str, Sequence[str], None] = "b8e2f4a6c913"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "race_courses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "race_id",
            sa.Uuid(),
            sa.ForeignKey("races.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("distance_km", sa.Float(), nullable=False),
        sa.Column("elevation_gain_m", sa.Float(), nullable=True),
        sa.Column("elevation_loss_m", sa.Float(), nullable=True),
        sa.Column("points", sa.JSON(), nullable=False),
        sa.Column("waypoints", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_race_courses_athlete_profile_id",
        "race_courses",
        ["athlete_profile_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_race_courses_athlete_profile_id", table_name="race_courses")
    op.drop_table("race_courses")
