"""parcours dessinés ou importés (page Navigation)

Revision ID: a4c6e8b0d2f3
Revises: f2b4d6a8c0e1
Create Date: 2026-12-13
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a4c6e8b0d2f3"
down_revision: Union[str, Sequence[str], None] = "f2b4d6a8c0e1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "planned_routes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("distance_km", sa.Float(), nullable=False),
        sa.Column("elevation_gain_m", sa.Float(), nullable=True),
        sa.Column("elevation_loss_m", sa.Float(), nullable=True),
        sa.Column("anchors", sa.JSON(), nullable=False),
        sa.Column("legs", sa.JSON(), nullable=False),
        sa.Column("waypoints", sa.JSON(), nullable=False),
        sa.Column("preview", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_planned_routes_athlete_profile_id", "planned_routes", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_planned_routes_athlete_profile_id", table_name="planned_routes")
    op.drop_table("planned_routes")
