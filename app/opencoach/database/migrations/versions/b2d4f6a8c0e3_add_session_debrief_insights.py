"""contexte, comparaison et suite dans le débrief d'une séance

Les débriefs déjà enregistrés ne sont pas recalculés : colonne vide.

Revision ID: b2d4f6a8c0e3
Revises: a1c3e5f7b9d2
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2d4f6a8c0e3"
down_revision: Union[str, Sequence[str], None] = "a1c3e5f7b9d2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "session_execution_analyses",
        sa.Column("insights", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    with op.batch_alter_table("session_execution_analyses") as batch:
        batch.drop_column("insights")
