"""Documents de l'athlète, chiffrés

Revision ID: b1c3e5a7d9f2
Revises: a9b1c3d5e7f0
Create Date: 2026-12-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b1c3e5a7d9f2"
down_revision: Union[str, Sequence[str], None] = "a9b1c3d5e7f0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "athlete_documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("expires_on", sa.Date(), nullable=True),
        sa.Column("fields_encrypted", sa.LargeBinary(), nullable=False),
        sa.Column("alerts_sent", sa.JSON(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["athlete_profile_id"], ["athlete_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("athlete_profile_id", "kind", name="uq_athlete_documents_kind"),
    )
    op.create_index("ix_athlete_documents_athlete_profile_id", "athlete_documents", ["athlete_profile_id"])
    op.create_table(
        "athlete_document_files",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=False),
        sa.Column("side", sa.String(length=10), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("content_type", sa.String(length=50), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("data_encrypted", sa.LargeBinary(), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["document_id"], ["athlete_documents.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("document_id", "side", name="uq_athlete_document_files_side"),
    )
    op.create_index("ix_athlete_document_files_document_id", "athlete_document_files", ["document_id"])


def downgrade() -> None:
    op.drop_index("ix_athlete_document_files_document_id", table_name="athlete_document_files")
    op.drop_table("athlete_document_files")
    op.drop_index("ix_athlete_documents_athlete_profile_id", table_name="athlete_documents")
    op.drop_table("athlete_documents")
