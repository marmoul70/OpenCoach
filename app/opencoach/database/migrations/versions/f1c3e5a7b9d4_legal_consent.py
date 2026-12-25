"""Confidentialité : responsable de l'instance et consentement des comptes

Revision ID: f1c3e5a7b9d4
Revises: e9b1d3f5a7c2
Create Date: 2026-12-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f1c3e5a7b9d4"
down_revision: Union[str, Sequence[str], None] = "e9b1d3f5a7c2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "legal_settings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("controller_name", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("contact_email", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("terms_version", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("terms_accepted_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("terms_accepted_at")
        batch.drop_column("terms_version")
    op.drop_table("legal_settings")
