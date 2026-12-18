"""souvenir de l'année envoyé une fois par an

Revision ID: a5c7e9b1d3f6
Revises: f3b5d7e9a1c4
Create Date: 2026-12-18
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a5c7e9b1d3f6"
down_revision: Union[str, Sequence[str], None] = "f3b5d7e9a1c4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("year_souvenir_sent", sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("year_souvenir_sent")
