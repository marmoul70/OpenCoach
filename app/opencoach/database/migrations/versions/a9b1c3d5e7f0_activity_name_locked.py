"""Nom d'une sortie changé par l'athlète

Revision ID: a9b1c3d5e7f0
Revises: f6d8a0c2e4b7
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a9b1c3d5e7f0"
down_revision: Union[str, Sequence[str], None] = "f6d8a0c2e4b7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.add_column(sa.Column("name_locked", sa.Boolean(), nullable=False, server_default="0"))


def downgrade() -> None:
    with op.batch_alter_table("activities") as batch:
        batch.drop_column("name_locked")
