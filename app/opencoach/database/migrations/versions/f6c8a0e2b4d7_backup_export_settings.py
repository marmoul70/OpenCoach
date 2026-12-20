"""Destination externe des sauvegardes (NAS)

Revision ID: f6c8a0e2b4d7
Revises: e5b7d9f1a3c6
Create Date: 2026-12-20
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6c8a0e2b4d7"
down_revision: Union[str, Sequence[str], None] = "e5b7d9f1a3c6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "backup_export_settings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("mode", sa.String(length=10), nullable=False),
        sa.Column("smb_host", sa.String(length=255), nullable=True),
        sa.Column("smb_share", sa.String(length=255), nullable=True),
        sa.Column("smb_path", sa.String(length=500), nullable=True),
        sa.Column("smb_username", sa.String(length=255), nullable=True),
        sa.Column("encrypted_password", sa.LargeBinary(), nullable=True),
        sa.Column("folder_path", sa.String(length=500), nullable=True),
        sa.Column("retention_days", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("backup_export_settings")
