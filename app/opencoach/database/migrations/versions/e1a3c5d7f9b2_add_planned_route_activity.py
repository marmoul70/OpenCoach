"""parcours rangé depuis une sortie déjà faite

Revision ID: e1a3c5d7f9b2
Revises: d0f2b4c6e8a1
Create Date: 2026-12-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e1a3c5d7f9b2"
down_revision: Union[str, Sequence[str], None] = "d0f2b4c6e8a1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("planned_routes", sa.Column("activity_id", sa.Uuid(), nullable=True))


def downgrade() -> None:
    op.drop_column("planned_routes", "activity_id")
