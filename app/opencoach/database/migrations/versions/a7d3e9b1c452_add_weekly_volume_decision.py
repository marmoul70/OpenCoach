"""décision de l'athlète sur le dépassement du volume hebdomadaire

Le volume déclaré dans le profil reste un repère : une grosse semaine
peut le dépasser. L'athlète valide le dépassement (``accepted``) ou
demande une semaine réduite (``reduced``), plafonnée à
``volume_cap_minutes``.

Revision ID: a7d3e9b1c452
Revises: f3c9d7e2b514
Create Date: 2026-12-05
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7d3e9b1c452"
down_revision: Union[str, Sequence[str], None] = "f3c9d7e2b514"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("weekly_training_plans") as batch:
        batch.add_column(
            sa.Column("volume_decision", sa.String(length=20), nullable=True)
        )
        batch.add_column(
            sa.Column("volume_cap_minutes", sa.Float(), nullable=True)
        )


def downgrade() -> None:
    with op.batch_alter_table("weekly_training_plans") as batch:
        batch.drop_column("volume_cap_minutes")
        batch.drop_column("volume_decision")
