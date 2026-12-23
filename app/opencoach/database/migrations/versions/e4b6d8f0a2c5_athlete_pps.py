"""Pass Prévention Santé dans le profil sportif

Revision ID: e4b6d8f0a2c5
Revises: d2f4b6c8e0a3
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e4b6d8f0a2c5"
down_revision: Union[str, Sequence[str], None] = "d2f4b6c8e0a3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.add_column(sa.Column("pps_number", sa.String(length=40), nullable=True))
        batch.add_column(sa.Column("pps_issued_on", sa.Date(), nullable=True))
        batch.add_column(sa.Column("pps_alerts_sent", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("pps_alerts_sent")
        batch.drop_column("pps_issued_on")
        batch.drop_column("pps_number")
