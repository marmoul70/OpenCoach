"""Mes séances de renfo et séances à la carte faites

Revision ID: d8f0a2b4c6e9
Revises: c6e8a0b2d4f7
Create Date: 2026-12-26
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d8f0a2b4c6e9"
down_revision: Union[str, Sequence[str], None] = "c6e8a0b2d4f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "saved_strength_sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("exercises", sa.JSON(), nullable=False),
        sa.Column("last_done_on", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_saved_strength_sessions_athlete_profile_id", "saved_strength_sessions", ["athlete_profile_id"])
    op.create_table(
        "strength_logs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("done_on", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("exercises", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_strength_logs_athlete_profile_id", "strength_logs", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_strength_logs_athlete_profile_id", table_name="strength_logs")
    op.drop_table("strength_logs")
    op.drop_index("ix_saved_strength_sessions_athlete_profile_id", table_name="saved_strength_sessions")
    op.drop_table("saved_strength_sessions")
