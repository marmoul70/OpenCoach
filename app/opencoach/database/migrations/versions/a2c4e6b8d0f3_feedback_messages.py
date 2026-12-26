"""Messages des athlètes à l'administrateur

Revision ID: a2c4e6b8d0f3
Revises: f1c3e5a7b9d4
Create Date: 2026-12-26
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a2c4e6b8d0f3"
down_revision: Union[str, Sequence[str], None] = "f1c3e5a7b9d4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "feedback_messages",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(length=10), nullable=False),
        sa.Column("message", sa.String(length=2000), nullable=False),
        sa.Column("page", sa.String(length=200), nullable=True),
        sa.Column("app_version", sa.String(length=20), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("read_at", sa.DateTime(), nullable=True),
        sa.Column("reply", sa.String(length=2000), nullable=True),
        sa.Column("replied_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_feedback_messages_user_id", "feedback_messages", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_feedback_messages_user_id", table_name="feedback_messages")
    op.drop_table("feedback_messages")
