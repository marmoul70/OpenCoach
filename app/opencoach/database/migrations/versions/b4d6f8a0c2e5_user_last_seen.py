"""Jour de la dernière visite d'un compte (vue d'ensemble de l'administration)

Revision ID: b4d6f8a0c2e5
Revises: a2c4e6b8d0f3
Create Date: 2026-12-26
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b4d6f8a0c2e5"
down_revision: Union[str, Sequence[str], None] = "a2c4e6b8d0f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("last_seen_on", sa.Date(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("last_seen_on")
