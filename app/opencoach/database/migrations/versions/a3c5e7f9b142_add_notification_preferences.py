"""préférences de notifications par compte

Chaque type de notification (briefing du matin, bilan du mois…) peut
être coupé par l'athlète ; absent = activé.

Revision ID: a3c5e7f9b142
Revises: f1b3d5c7a926
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a3c5e7f9b142"
down_revision: Union[str, Sequence[str], None] = "f1b3d5c7a926"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("notification_preferences", sa.JSON(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("notification_preferences")
