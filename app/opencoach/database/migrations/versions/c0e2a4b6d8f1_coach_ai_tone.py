"""Ton de CoachIA choisi par l'athlète

Revision ID: c0e2a4b6d8f1
Revises: b8d0f2a4c6e9
Create Date: 2026-12-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c0e2a4b6d8f1"
down_revision: Union[str, Sequence[str], None] = "b8d0f2a4c6e9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("coach_ai_settings") as batch:
        batch.add_column(sa.Column("tone", sa.String(length=20), nullable=False, server_default="equilibre"))


def downgrade() -> None:
    with op.batch_alter_table("coach_ai_settings") as batch:
        batch.drop_column("tone")
