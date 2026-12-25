"""Paire choisie par l'athlète pour une séance (proposée par le coach, modifiable)

Revision ID: b3d5f7a9c1e4
Revises: c1e3a5b7d9f2
Create Date: 2026-12-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b3d5f7a9c1e4"
down_revision: Union[str, Sequence[str], None] = "c1e3a5b7d9f2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("training_sessions") as batch:
        batch.add_column(sa.Column("shoe_id", sa.String(length=100), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("training_sessions") as batch:
        batch.drop_column("shoe_id")
