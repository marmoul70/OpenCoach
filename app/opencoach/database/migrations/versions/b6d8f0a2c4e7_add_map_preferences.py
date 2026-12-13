"""préférences de carte par compte

Fond de carte par défaut et sentiers balisés ; NULL = réglages d'origine.

Revision ID: b6d8f0a2c4e7
Revises: a4c6e8b0d2f3
Create Date: 2026-12-13
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b6d8f0a2c4e7"
down_revision: Union[str, Sequence[str], None] = "a4c6e8b0d2f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("map_preferences", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("map_preferences")
