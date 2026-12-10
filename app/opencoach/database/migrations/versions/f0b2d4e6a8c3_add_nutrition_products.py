"""produits de ravitaillement (gels, compotes, poudre de boisson)

Valeurs par portion : glucides, sodium, caféine et, pour une poudre, le
volume d'eau d'une dose. Servent au calcul des quantités pour une course.

Revision ID: f0b2d4e6a8c3
Revises: e8a0c2d4f6b1
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f0b2d4e6a8c3"
down_revision: Union[str, Sequence[str], None] = "e8a0c2d4f6b1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "nutrition_products",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("brand", sa.String(length=80), nullable=True),
        sa.Column("carbohydrates_g", sa.Float(), nullable=False),
        sa.Column("sodium_mg", sa.Float(), nullable=True),
        sa.Column("caffeine_mg", sa.Float(), nullable=True),
        sa.Column("serving_volume_ml", sa.Float(), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_nutrition_products_athlete_profile_id", "nutrition_products", ["athlete_profile_id"])


def downgrade() -> None:
    op.drop_index("ix_nutrition_products_athlete_profile_id", table_name="nutrition_products")
    op.drop_table("nutrition_products")
