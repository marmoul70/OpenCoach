"""Matériel d'une séance sans course

Revision ID: c1d3e5f7a9b0
Revises: b9d1f3a5c7e2
Create Date: 2026-12-30

Une séance de renfo, de musculation ou de souplesse garde le matériel que
l'athlète a choisi (plusieurs objets possibles), à la place de la paire.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c1d3e5f7a9b0"
down_revision: Union[str, Sequence[str], None] = "b9d1f3a5c7e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("training_sessions") as batch:
        batch.add_column(sa.Column("gear_ids", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("training_sessions") as batch:
        batch.drop_column("gear_ids")
