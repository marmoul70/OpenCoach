"""date de référence du kilométrage des chaussures

Les sorties postérieures à la dernière saisie des km d'une paire lui
sont rattachées automatiquement. Les paires existantes prennent la
date de la migration : leurs km saisis couvrent déjà l'historique.

Revision ID: b8e2f4a6c913
Revises: a7d3e9b1c452
Create Date: 2026-12-06
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b8e2f4a6c913"
down_revision: Union[str, Sequence[str], None] = "a7d3e9b1c452"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_shoes") as batch:
        batch.add_column(
            sa.Column("mileage_reference_at", sa.DateTime(), nullable=True)
        )
    op.execute(
        "UPDATE athlete_shoes SET mileage_reference_at = CURRENT_TIMESTAMP"
    )


def downgrade() -> None:
    with op.batch_alter_table("athlete_shoes") as batch:
        batch.drop_column("mileage_reference_at")
