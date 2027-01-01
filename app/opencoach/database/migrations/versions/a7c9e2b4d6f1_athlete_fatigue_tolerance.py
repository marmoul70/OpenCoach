"""Tolérance à la fatigue et dates de choix du niveau

Revision ID: a7c9e2b4d6f1
Revises: e5a7c9b1d3f4
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7c9e2b4d6f1"
down_revision: Union[str, Sequence[str], None] = "e5a7c9b1d3f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        # Comptes existants : « Normal », le comportement d'avant.
        batch.add_column(sa.Column("fatigue_tolerance", sa.String(20), nullable=False, server_default="normal"))
        batch.add_column(sa.Column("experience_set_on", sa.Date(), nullable=True))
        batch.add_column(sa.Column("fatigue_tolerance_set_on", sa.Date(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("fatigue_tolerance_set_on")
        batch.drop_column("experience_set_on")
        batch.drop_column("fatigue_tolerance")
