"""Tailles : sur chaque paire et chaque objet, et tailles habituelles de l'athlète

Revision ID: c1e3a5b7d9f2
Revises: a0c2e4f6b8d1
Create Date: 2026-12-24
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c1e3a5b7d9f2"
down_revision: Union[str, Sequence[str], None] = "a0c2e4f6b8d1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_shoes") as batch:
        batch.add_column(sa.Column("size", sa.String(length=12), nullable=True))
    with op.batch_alter_table("athlete_gear") as batch:
        batch.add_column(sa.Column("size", sa.String(length=20), nullable=True))
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.add_column(sa.Column("sizes", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("sizes")
    with op.batch_alter_table("athlete_gear") as batch:
        batch.drop_column("size")
    with op.batch_alter_table("athlete_shoes") as batch:
        batch.drop_column("size")
