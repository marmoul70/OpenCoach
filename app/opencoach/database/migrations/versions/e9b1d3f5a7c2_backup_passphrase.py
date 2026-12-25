"""Copies du NAS chiffrées : phrase secrète

Revision ID: e9b1d3f5a7c2
Revises: d7f9b1c3e5a8
Create Date: 2026-12-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e9b1d3f5a7c2"
down_revision: Union[str, Sequence[str], None] = "d7f9b1c3e5a8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("backup_export_settings") as batch:
        batch.add_column(sa.Column("encrypted_passphrase", sa.LargeBinary(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("backup_export_settings") as batch:
        batch.drop_column("encrypted_passphrase")
