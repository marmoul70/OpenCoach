"""stock de nutrition : code-barres, conditionnement, portions et consommation

Revision ID: d0f2b4c6e8a1
Revises: c8e0a2d4f6b9
Create Date: 2026-12-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d0f2b4c6e8a1"
down_revision: Union[str, Sequence[str], None] = "c8e0a2d4f6b9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("nutrition_products", sa.Column("barcode", sa.String(length=32), nullable=True))
    op.add_column("nutrition_products", sa.Column("pack_servings", sa.Float(), nullable=True))
    op.add_column("nutrition_products", sa.Column("pack_weight_g", sa.Float(), nullable=True))
    op.add_column("nutrition_products", sa.Column("serving_weight_g", sa.Float(), nullable=True))
    op.add_column("budget_entries", sa.Column("servings", sa.Float(), nullable=True))
    op.add_column("budget_entries", sa.Column("servings_left", sa.Float(), nullable=True))
    op.create_table(
        "nutrition_consumptions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("product_id", sa.Uuid(), nullable=False),
        sa.Column("training_session_id", sa.Uuid(), nullable=True),
        sa.Column("activity_id", sa.Uuid(), nullable=True),
        sa.Column("consumed_on", sa.Date(), nullable=False),
        sa.Column("label", sa.String(length=255), nullable=False),
        sa.Column("servings", sa.Float(), nullable=False),
        sa.Column("carbohydrates_g", sa.Float(), nullable=False),
        sa.Column("sodium_mg", sa.Float(), nullable=True),
        sa.Column("allocations", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    for column in ("athlete_profile_id", "training_session_id", "activity_id"):
        op.create_index(f"ix_nutrition_consumptions_{column}", "nutrition_consumptions", [column])


def downgrade() -> None:
    for column in ("activity_id", "training_session_id", "athlete_profile_id"):
        op.drop_index(f"ix_nutrition_consumptions_{column}", table_name="nutrition_consumptions")
    op.drop_table("nutrition_consumptions")
    op.drop_column("budget_entries", "servings_left")
    op.drop_column("budget_entries", "servings")
    op.drop_column("nutrition_products", "serving_weight_g")
    op.drop_column("nutrition_products", "pack_weight_g")
    op.drop_column("nutrition_products", "pack_servings")
    op.drop_column("nutrition_products", "barcode")
