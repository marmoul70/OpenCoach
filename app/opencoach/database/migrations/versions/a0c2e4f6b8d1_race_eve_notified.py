"""Veille de course déjà annoncée (notification envoyée une seule fois)

Revision ID: a0c2e4f6b8d1
Revises: f8b0c2d4e6a9
Create Date: 2026-12-24
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a0c2e4f6b8d1"
down_revision: Union[str, Sequence[str], None] = "f8b0c2d4e6a9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.add_column(sa.Column("eve_notified_on", sa.Date(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.drop_column("eve_notified_on")
