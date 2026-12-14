"""séances de souplesse faites

Revision ID: c8e0a2d4f6b9
Revises: b6d8f0a2c4e7
Create Date: 2026-12-15
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c8e0a2d4f6b9"
down_revision: Union[str, Sequence[str], None] = "b6d8f0a2c4e7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "mobility_logs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("routine", sa.String(length=20), nullable=False),
        sa.UniqueConstraint("athlete_profile_id", "date", name="uq_mobility_logs_profile_date"),
    )
    op.create_index("ix_mobility_logs_athlete_profile_id", "mobility_logs", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_mobility_logs_athlete_profile_id", table_name="mobility_logs")
    op.drop_table("mobility_logs")
