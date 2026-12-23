"""Certificat PPS téléversé par l'athlète

Revision ID: f6d8a0c2e4b7
Revises: e4b6d8f0a2c5
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6d8a0c2e4b7"
down_revision: Union[str, Sequence[str], None] = "e4b6d8f0a2c5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pps_certificates",
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("content_type", sa.String(length=50), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["athlete_profile_id"], ["athlete_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("athlete_profile_id"),
    )


def downgrade() -> None:
    op.drop_table("pps_certificates")
