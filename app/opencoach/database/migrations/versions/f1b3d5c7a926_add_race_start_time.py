"""heure de départ d'une course

Optionnelle : sert à la météo du jour J, aux heures de passage de la
fiche de course et à l'agenda.

Revision ID: f1b3d5c7a926
Revises: e4a9c2f7b158
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f1b3d5c7a926"
down_revision: Union[str, Sequence[str], None] = "e4a9c2f7b158"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.add_column(sa.Column("start_time", sa.Time(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("races") as batch:
        batch.drop_column("start_time")
