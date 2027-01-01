"""Codes-barres du matériel et preuves d'achat

Revision ID: e5a7c9b1d3f4
Revises: d3f5a7c9e1b2
Create Date: 2027-01-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e5a7c9b1d3f4"
down_revision: Union[str, Sequence[str], None] = "d3f5a7c9e1b2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "equipment_barcodes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("barcode", sa.String(14), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("brand", sa.String(80), nullable=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("category", sa.String(40), nullable=True),
        sa.Column("size", sa.String(20), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("athlete_profile_id", "barcode", name="uq_equipment_barcodes_code"),
    )
    op.create_index("ix_equipment_barcodes_athlete_profile_id", "equipment_barcodes", ["athlete_profile_id"])
    op.create_table(
        "purchase_proofs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("ref_id", sa.String(100), nullable=False),
        sa.Column("label", sa.String(255), nullable=False),
        sa.Column("purchased_on", sa.Date(), nullable=True),
        sa.Column("file_name", sa.String(255), nullable=False),
        sa.Column("content_type", sa.String(50), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("data_encrypted", sa.LargeBinary(), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_purchase_proofs_athlete_profile_id", "purchase_proofs", ["athlete_profile_id"])
    op.create_index("ix_purchase_proofs_ref_id", "purchase_proofs", ["ref_id"])


def downgrade() -> None:
    op.drop_table("purchase_proofs")
    op.drop_table("equipment_barcodes")
