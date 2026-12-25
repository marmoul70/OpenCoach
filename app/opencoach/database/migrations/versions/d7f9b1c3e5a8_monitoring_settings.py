"""Surveillance externe : adresses de pulsation du serveur et de la sauvegarde

Revision ID: d7f9b1c3e5a8
Revises: c5e7a9b1d3f6
Create Date: 2026-12-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d7f9b1c3e5a8"
down_revision: Union[str, Sequence[str], None] = "c5e7a9b1d3f6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "monitoring_settings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("encrypted_heartbeat_url", sa.LargeBinary(), nullable=True),
        sa.Column("encrypted_backup_url", sa.LargeBinary(), nullable=True),
        sa.Column("heartbeat_at", sa.DateTime(), nullable=True),
        sa.Column("heartbeat_error", sa.String(length=300), nullable=True),
        sa.Column("backup_ping_at", sa.DateTime(), nullable=True),
        sa.Column("backup_error", sa.String(length=300), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("monitoring_settings")
