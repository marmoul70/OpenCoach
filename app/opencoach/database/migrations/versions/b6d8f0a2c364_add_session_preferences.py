"""séances et exercices favoris / à éviter

Choisis par l'athlète dans la bibliothèque de séances ; le moteur en
tient compte dans sa rotation des variantes.

Revision ID: b6d8f0a2c364
Revises: a3c5e7f9b142
Create Date: 2026-12-09
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b6d8f0a2c364"
down_revision: Union[str, Sequence[str], None] = "a3c5e7f9b142"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "session_preferences",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "athlete_profile_id",
            sa.Uuid(),
            sa.ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("preference", sa.String(length=20), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("athlete_profile_id", "name", name="uq_session_preferences_profile_name"),
    )
    op.create_index(
        "ix_session_preferences_athlete_profile_id",
        "session_preferences",
        ["athlete_profile_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_session_preferences_athlete_profile_id", table_name="session_preferences")
    op.drop_table("session_preferences")
