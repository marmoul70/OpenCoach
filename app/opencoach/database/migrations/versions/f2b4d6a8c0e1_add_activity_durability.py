"""endurance des sorties longues

Une mesure par sortie (dérive cardiaque à effort égal, température), pour
suivre la progression sans relire tous les flux à chaque affichage.

Revision ID: f2b4d6a8c0e1
Revises: e8a0d2f4c6b9
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f2b4d6a8c0e1"
down_revision: Union[str, Sequence[str], None] = "e8a0d2f4c6b9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "activity_durability",
        sa.Column(
            "activity_id",
            sa.Uuid(),
            sa.ForeignKey("activities.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("drift_percent", sa.Float(), nullable=True),
        sa.Column("temperature_c", sa.Float(), nullable=True),
        sa.Column("weather_checked_at", sa.DateTime(), nullable=True),
        sa.Column("method_version", sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("activity_durability")
