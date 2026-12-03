"""supprimer les tables héritées de l'ancien coach IA

Le coach OpenCoach est désormais 100 % Python et déterministe :
les tables ai_coach_preferences et ai_data_proposals ne sont plus
utilisées par aucun code.

Revision ID: f3c9d7e2b514
Revises: e2b8c4f1a937
Create Date: 2026-12-03
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f3c9d7e2b514"
down_revision: Union[str, Sequence[str], None] = "e2b8c4f1a937"
branch_labels = None
depends_on = None


def _tables_existantes() -> set[str]:
    return set(sa.inspect(op.get_bind()).get_table_names())


def upgrade() -> None:
    tables = _tables_existantes()

    if "ai_data_proposals" in tables:
        op.drop_index(
            "ix_ai_data_proposals_athlete_profile_id",
            table_name="ai_data_proposals",
        )
        op.drop_table("ai_data_proposals")

    if "ai_coach_preferences" in tables:
        op.drop_index(
            "ix_ai_coach_preferences_user_id",
            table_name="ai_coach_preferences",
        )
        op.drop_table("ai_coach_preferences")


def downgrade() -> None:
    # Recrée les tables vides, avec leur schéma d'origine.
    op.create_table(
        "ai_coach_preferences",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("personality", sa.String(length=24), nullable=False),
        sa.Column("firmness", sa.Integer(), nullable=False),
        sa.Column("motivation", sa.Integer(), nullable=False),
        sa.Column("response_style", sa.String(length=24), nullable=False),
        sa.Column("custom_prompt", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_ai_coach_preferences_user_id",
        "ai_coach_preferences",
        ["user_id"],
        unique=True,
    )

    op.create_table(
        "ai_data_proposals",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("athlete_profile_id", sa.Uuid(), nullable=False),
        sa.Column("field_key", sa.String(length=80), nullable=False),
        sa.Column("proposed_value", sa.JSON(), nullable=False),
        sa.Column("existing_value", sa.JSON(), nullable=True),
        sa.Column("unit", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("confirmed_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(
            ["athlete_profile_id"],
            ["athlete_profiles.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_ai_data_proposals_athlete_profile_id",
        "ai_data_proposals",
        ["athlete_profile_id"],
        unique=False,
    )
