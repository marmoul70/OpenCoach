"""Rappels datés de l'athlète

Revision ID: e5b7d9f1a3c6
Revises: d2a4c6e8f0b1
Create Date: 2026-12-20
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e5b7d9f1a3c6"
down_revision: Union[str, Sequence[str], None] = "d2a4c6e8f0b1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "reminders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("note", sa.String(length=500), nullable=True),
        sa.Column("remind_on", sa.Date(), nullable=False),
        sa.Column("remind_at", sa.Time(), nullable=False),
        sa.Column("race_id", sa.Uuid(), nullable=True),
        sa.Column("sent_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_reminders_athlete_profile_id", "reminders", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_reminders_athlete_profile_id", table_name="reminders")
    op.drop_table("reminders")
