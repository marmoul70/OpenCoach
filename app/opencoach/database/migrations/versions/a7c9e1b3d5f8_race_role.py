"""Façon de courir une course de préparation

Revision ID: a7c9e1b3d5f8
Revises: f6c8a0e2b4d7
Create Date: 2026-12-21
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7c9e1b3d5f8"
down_revision: Union[str, Sequence[str], None] = "f6c8a0e2b4d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.add_column(sa.Column("race_role", sa.String(length=20), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.drop_column("race_role")
