"""ajouter le rôle administrateur et la version de session des comptes

Revision ID: e2b8c4f1a937
Revises: d4f7a9c2e610
Create Date: 2026-12-03
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e2b8c4f1a937"
down_revision: Union[str, Sequence[str], None] = "d4f7a9c2e610"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(
            sa.Column(
                "is_admin",
                sa.Boolean(),
                nullable=False,
                server_default=sa.false(),
            )
        )
        batch_op.add_column(
            sa.Column(
                "session_version",
                sa.Integer(),
                nullable=False,
                server_default="0",
            )
        )

    # Le premier compte créé devient administrateur de l'instance.
    op.execute(
        """
        UPDATE users
        SET is_admin = 1
        WHERE id = (
            SELECT id FROM users
            ORDER BY created_at ASC
            LIMIT 1
        )
        """
    )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("session_version")
        batch_op.drop_column("is_admin")
