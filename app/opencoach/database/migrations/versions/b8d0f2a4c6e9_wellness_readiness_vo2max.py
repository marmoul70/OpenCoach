"""Récupération et VO2max centralisées dans les relevés quotidiens

Revision ID: b8d0f2a4c6e9
Revises: a7c9e1b3d5f8
Create Date: 2026-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b8d0f2a4c6e9"
down_revision: Union[str, Sequence[str], None] = "a7c9e1b3d5f8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("wellness_daily") as batch:
        batch.add_column(sa.Column("readiness_percent", sa.Float(), nullable=True))
        batch.add_column(sa.Column("vo2max", sa.Float(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("wellness_daily") as batch:
        batch.drop_column("vo2max")
        batch.drop_column("readiness_percent")
