"""Priorité du bloc et coup de pouce aux nouveaux athlètes

Revision ID: b9d1f3a5c7e4
Revises: a7c9e2b4d6f1
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b9d1f3a5c7e4"
down_revision: Union[str, Sequence[str], None] = "a7c9e2b4d6f1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("weekly_training_plans", sa.Column("training_focus", sa.String(20), nullable=True))
    op.add_column("users", sa.Column("setup_nudge_sent_on", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "setup_nudge_sent_on")
    op.drop_column("weekly_training_plans", "training_focus")
