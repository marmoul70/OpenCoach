"""Courbes des sorties compressées

Revision ID: c1e3a5d7f9b2
Revises: b9d1f3a5c7e4
Create Date: 2027-01-01

Par petits paquets validés un à un : le serveur continue d'écrire pendant la conversion,
et une conversion interrompue reprend où elle en était.
"""

import json
import time
import zlib
from typing import Callable, Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c1e3a5d7f9b2"
down_revision: Union[str, Sequence[str], None] = "b9d1f3a5c7e4"
branch_labels = None
depends_on = None

BATCH = 50
PAUSE_SECONDS = 0.03


def _pack(text: str) -> bytes:
    return zlib.compress(json.dumps(json.loads(text), separators=(",", ":")).encode(), 6)


def _unpack(packed: bytes) -> str:
    return json.dumps(json.loads(zlib.decompress(packed)))


def _convert(stored_as: str, change: Callable) -> None:
    with op.get_context().autocommit_block():
        db = op.get_bind()
        ids = [row[0] for row in db.exec_driver_sql(
            "SELECT id FROM activity_streams WHERE typeof(data) = ?", (stored_as,)
        )]
        for start in range(0, len(ids), BATCH):
            # Lecture et calcul hors verrou ; l'écriture, elle, ne dure que quelques millisecondes.
            changes = []
            for stream_id in ids[start:start + BATCH]:
                row = db.exec_driver_sql(
                    "SELECT data FROM activity_streams WHERE id = ? AND typeof(data) = ?", (stream_id, stored_as)
                ).first()
                if row is not None:
                    changes.append((change(row[0]), stream_id, row[0]))
            db.exec_driver_sql("BEGIN IMMEDIATE")
            try:
                for values in changes:
                    # Courbe remplacée entre-temps : laissée telle quelle, elle se lit sous les deux formes.
                    db.exec_driver_sql("UPDATE activity_streams SET data = ? WHERE id = ? AND data = ?", values)
            except BaseException:
                db.exec_driver_sql("ROLLBACK")
                raise
            db.exec_driver_sql("COMMIT")
            # Laisse passer les écritures du serveur, sinon elles attendraient toute la conversion.
            time.sleep(PAUSE_SECONDS)
        if ids:
            try:
                db.exec_driver_sql("VACUUM")
            except sa.exc.OperationalError:
                # Base occupée : la place libérée sera réutilisée par les prochaines écritures.
                pass


def upgrade() -> None:
    _convert("text", _pack)


def downgrade() -> None:
    _convert("blob", _unpack)
