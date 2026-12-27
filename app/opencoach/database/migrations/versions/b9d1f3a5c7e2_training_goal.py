"""Objectif d'entraînement sans course

Revision ID: b9d1f3a5c7e2
Revises: a4d6f8b0c2e5
Create Date: 2026-12-27

Quand aucune course principale n'est prévue, l'athlète choisit un objectif
(garder la forme, gagner en vitesse…). Un changement vaut à partir de la
semaine suivante : l'objectif d'avant reste lu jusque-là.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b9d1f3a5c7e2"
down_revision: Union[str, Sequence[str], None] = "a4d6f8b0c2e5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.add_column(sa.Column("training_goal", sa.String(length=20), nullable=True))
        batch.add_column(sa.Column("training_goal_previous", sa.String(length=20), nullable=True))
        batch.add_column(sa.Column("training_goal_started_on", sa.Date(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("training_goal_started_on")
        batch.drop_column("training_goal_previous")
        batch.drop_column("training_goal")
