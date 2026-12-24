"""Domicile de l'athlète (facultatif) : adresse et coordonnées.

Revision ID: c3e5a7b9d1f4
Revises: b1c3e5a7d9f2
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3e5a7b9d1f4"
down_revision: Union[str, Sequence[str], None] = "b1c3e5a7d9f2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.add_column(sa.Column("home_address", sa.String(255), nullable=True))
        batch.add_column(sa.Column("home_latitude", sa.Float(), nullable=True))
        batch.add_column(sa.Column("home_longitude", sa.Float(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("athlete_profiles") as batch:
        batch.drop_column("home_longitude")
        batch.drop_column("home_latitude")
        batch.drop_column("home_address")
