"""lien public d'un parcours (image de la carte et GPX)

Revision ID: b7d9f1a3c5e8
Revises: a5c7e9b1d3f6
Create Date: 2026-12-19
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b7d9f1a3c5e8"
down_revision: Union[str, Sequence[str], None] = "a5c7e9b1d3f6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "route_shares",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("route_id", sa.Uuid(), nullable=False),
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("token_encrypted", sa.LargeBinary(), nullable=False),
        sa.Column("image", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["route_id"], ["planned_routes.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["athlete_profile_id"], ["athlete_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("route_id"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("ix_route_shares_athlete_profile_id", "route_shares", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_route_shares_athlete_profile_id", table_name="route_shares")
    op.drop_table("route_shares")
