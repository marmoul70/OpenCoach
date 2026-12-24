"""Séance en plus : titre et sport de la sortie renommée ou corrigée

Revision ID: e7a9c1b3d5f8
Revises: d5f7a9c1e3b6
Create Date: 2026-12-24
"""

from typing import Sequence, Union

from alembic import op


revision: str = "e7a9c1b3d5f8"
down_revision: Union[str, Sequence[str], None] = "d5f7a9c1e3b6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Les sorties renommées avant cette version : leur séance en plus garde l'ancien nom.
    op.execute(
        "UPDATE training_sessions SET title = ("
        " SELECT a.name FROM activities a WHERE a.id = training_sessions.activity_id"
        ") WHERE type = 'supplementary' AND activity_id IN ("
        " SELECT id FROM activities WHERE name_locked = 1)"
    )


def downgrade() -> None:
    pass
