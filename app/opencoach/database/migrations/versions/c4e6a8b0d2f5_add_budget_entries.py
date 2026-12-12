"""dépenses de l'athlète et péremption des produits de nutrition

Revision ID: c4e6a8b0d2f5
Revises: b2d4f6a8c0e3
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4e6a8b0d2f5"
down_revision: Union[str, Sequence[str], None] = "b2d4f6a8c0e3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "budget_entries",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("ref_id", sa.String(length=100), nullable=True),
        sa.Column("label", sa.String(length=255), nullable=False),
        sa.Column("category", sa.String(length=20), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=True),
        sa.Column("purchased_on", sa.Date(), nullable=True),
        sa.Column("notes", sa.String(length=300), nullable=True),
        sa.Column("expires_on", sa.Date(), nullable=True),
        sa.Column("finished", sa.Boolean(), nullable=False),
        sa.Column("expiry_notified", sa.String(length=10), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_budget_entries_athlete_profile_id",
        "budget_entries",
        ["athlete_profile_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_budget_entries_athlete_profile_id", table_name="budget_entries")
    op.drop_table("budget_entries")
