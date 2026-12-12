"""journal des problèmes de l'instance

Revision ID: d6f8b0c2e4a7
Revises: c4e6a8b0d2f5
Create Date: 2026-12-12
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d6f8b0c2e4a7"
down_revision: Union[str, Sequence[str], None] = "c4e6a8b0d2f5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "problem_reports",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("fingerprint", sa.String(length=64), nullable=False, unique=True),
        sa.Column("source", sa.String(length=10), nullable=False),
        sa.Column("level", sa.String(length=10), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("location", sa.String(length=200), nullable=True),
        sa.Column("detail", sa.Text(), nullable=True),
        sa.Column("version", sa.String(length=40), nullable=True),
        sa.Column("occurrences", sa.Integer(), nullable=False),
        sa.Column("first_seen_at", sa.DateTime(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(), nullable=False),
        sa.Column("resolved_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_problem_reports_last_seen_at", "problem_reports", ["last_seen_at"])


def downgrade() -> None:
    op.drop_index("ix_problem_reports_last_seen_at", table_name="problem_reports")
    op.drop_table("problem_reports")
