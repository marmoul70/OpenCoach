"""Records d'une sortie déjà regardés (notification envoyée une seule fois)

Revision ID: f8b0c2d4e6a9
Revises: e7a9c1b3d5f8
Create Date: 2026-12-24
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f8b0c2d4e6a9"
down_revision: Union[str, Sequence[str], None] = "e7a9c1b3d5f8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.add_column(sa.Column("records_checked_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.drop_column("records_checked_at")
