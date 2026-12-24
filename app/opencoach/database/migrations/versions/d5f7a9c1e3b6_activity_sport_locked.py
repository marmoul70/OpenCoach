"""Sport d'une sortie changé par l'athlète

Revision ID: d5f7a9c1e3b6
Revises: c3e5a7b9d1f4
Create Date: 2026-12-24
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d5f7a9c1e3b6"
down_revision: Union[str, Sequence[str], None] = "c3e5a7b9d1f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.add_column(sa.Column("sport_locked", sa.Boolean(), nullable=False, server_default="0"))


def downgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.drop_column("sport_locked")
