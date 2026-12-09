"""lien d'abonnement à l'agenda des courses

Un jeton secret par athlète : empreinte SHA-256 pour retrouver le flux,
version chiffrée pour réafficher le lien.

Revision ID: e4a9c2f7b158
Revises: d2b8f6a1c473
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e4a9c2f7b158"
down_revision: Union[str, Sequence[str], None] = "d2b8f6a1c473"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "calendar_feeds",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("token_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column("token_encrypted", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("calendar_feeds")
