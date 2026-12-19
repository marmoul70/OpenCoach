"""CoachIA : compte IA par utilisateur et conversations

Revision ID: d2a4c6e8f0b1
Revises: c9e1f3a5b7d0
Create Date: 2026-12-19
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d2a4c6e8f0b1"
down_revision: Union[str, Sequence[str], None] = "c9e1f3a5b7d0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "coach_ai_settings",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("provider", sa.String(length=20), nullable=False),
        sa.Column("encrypted_secret", sa.LargeBinary(), nullable=False),
        sa.Column("model", sa.String(length=20), nullable=False),
        sa.Column("actions_enabled", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "coach_ai_conversations",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id", sa.Uuid(), sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_coach_ai_conversations_athlete_profile_id", "coach_ai_conversations", ["athlete_profile_id"])
    op.create_table(
        "coach_ai_messages",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "conversation_id",
            sa.Uuid(),
            sa.ForeignKey("coach_ai_conversations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(length=10), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("page", sa.JSON(), nullable=True),
        sa.Column("meta", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_coach_ai_messages_conversation_id", "coach_ai_messages", ["conversation_id"])


def downgrade() -> None:
    op.drop_index("ix_coach_ai_messages_conversation_id", table_name="coach_ai_messages")
    op.drop_table("coach_ai_messages")
    op.drop_index("ix_coach_ai_conversations_athlete_profile_id", table_name="coach_ai_conversations")
    op.drop_table("coach_ai_conversations")
    op.drop_table("coach_ai_settings")
