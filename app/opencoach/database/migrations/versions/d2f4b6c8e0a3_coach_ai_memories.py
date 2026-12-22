"""Ce que CoachIA retient, validé par l'athlète

Revision ID: d2f4b6c8e0a3
Revises: c0e2a4b6d8f1
Create Date: 2026-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d2f4b6c8e0a3"
down_revision: Union[str, Sequence[str], None] = "c0e2a4b6d8f1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "coach_ai_memories",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("text", sa.String(length=200), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["athlete_profile_id"], ["athlete_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_coach_ai_memories_athlete_profile_id", "coach_ai_memories", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_coach_ai_memories_athlete_profile_id", table_name="coach_ai_memories")
    op.drop_table("coach_ai_memories")
