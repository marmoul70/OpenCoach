"""parcours associé à une séance, et dernier parcours envoyé à COROS

Revision ID: c9e1f3a5b7d0
Revises: b7d9f1a3c5e8
Create Date: 2026-12-19
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c9e1f3a5b7d0"
down_revision: Union[str, Sequence[str], None] = "b7d9f1a3c5e8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Sans clé étrangère : supprimer un parcours retire seulement l'association.
    with op.batch_alter_table("training_sessions") as batch:
        batch.add_column(sa.Column("planned_route_id", sa.Uuid(), nullable=True))
    with op.batch_alter_table("planned_routes") as batch:
        batch.add_column(sa.Column("coros_sent_hash", sa.String(length=64), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("planned_routes") as batch:
        batch.drop_column("coros_sent_hash")
    with op.batch_alter_table("training_sessions") as batch:
        batch.drop_column("planned_route_id")
