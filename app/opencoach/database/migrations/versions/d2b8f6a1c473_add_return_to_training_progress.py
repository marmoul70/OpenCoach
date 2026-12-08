"""suivi de la reprise après blessure ou maladie

Paliers validés par l'athlète, rechutes et réponses du feu vert final,
une ligne par arrêt (contrainte blessure ou maladie).

Revision ID: d2b8f6a1c473
Revises: c5e1a7d3f294
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d2b8f6a1c473"
down_revision: Union[str, Sequence[str], None] = "c5e1a7d3f294"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "return_to_training_progress",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "constraint_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_constraints.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("validated_steps", sa.Integer(), nullable=False),
        sa.Column("step_started_on", sa.Date(), nullable=False),
        sa.Column("setbacks", sa.Integer(), nullable=False),
        sa.Column("symptoms_free", sa.Boolean(), nullable=True),
        sa.Column("feels_ready", sa.Boolean(), nullable=True),
        sa.Column("clearance_confirmed", sa.Boolean(), nullable=True),
        sa.Column("completed_on", sa.Date(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_return_to_training_progress_athlete_profile_id",
        "return_to_training_progress",
        ["athlete_profile_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_return_to_training_progress_athlete_profile_id",
        table_name="return_to_training_progress",
    )
    op.drop_table("return_to_training_progress")
