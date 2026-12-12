"""date de notification d'un problème du journal

Revision ID: e8a0d2f4c6b9
Revises: d6f8b0c2e4a7
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e8a0d2f4c6b9"
down_revision: Union[str, Sequence[str], None] = "d6f8b0c2e4a7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("problem_reports", sa.Column("notified_at", sa.DateTime(), nullable=True))
    # Les problèmes déjà notés ne déclenchent pas de notification.
    op.execute("UPDATE problem_reports SET notified_at = last_seen_at")


def downgrade() -> None:
    op.drop_column("problem_reports", "notified_at")
