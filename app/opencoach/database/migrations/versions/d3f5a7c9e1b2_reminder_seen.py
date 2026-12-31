"""Rappel vu par l'athlète

Revision ID: d3f5a7c9e1b2
Revises: c1d3e5f7a9b0
Create Date: 2026-12-31

Un rappel parti et pas encore vu met une pastille sur « Rappels » dans le menu.
Les rappels déjà partis sont notés vus : pas de pastille pour l'historique.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d3f5a7c9e1b2"
down_revision: Union[str, Sequence[str], None] = "c1d3e5f7a9b0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("reminders") as batch:
        batch.add_column(sa.Column("seen_at", sa.DateTime(), nullable=True))
    op.execute("UPDATE reminders SET seen_at = sent_at WHERE sent_at IS NOT NULL")


def downgrade() -> None:
    with op.batch_alter_table("reminders") as batch:
        batch.drop_column("seen_at")
