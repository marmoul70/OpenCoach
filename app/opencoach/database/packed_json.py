"""Liste JSON rangée compressée dans sa colonne (courbes des sorties).

Une courbe de sortie fait des milliers de nombres qui se ressemblent : compressée, elle pèse
quatre fois moins et se relit aussi vite. La colonne accepte les deux formes : le texte JSON
d'origine et la forme compressée (zlib). On ne lit donc jamais cette colonne en SQL
(``json_each``…), toujours par SQLAlchemy.
"""

from __future__ import annotations

import json
import zlib
from typing import Any

from sqlalchemy.types import UserDefinedType

# 1.163.1 : les deux formes sont lues, l'écriture reste en texte. La version suivante écrira
# compressé : un retour arrière d'une version doit toujours pouvoir lire la base.
WRITE_PACKED = False

_LEVEL = 6


def pack(value: Any) -> bytes:
    return zlib.compress(json.dumps(value, separators=(",", ":")).encode(), _LEVEL)


def unpack(stored: str | bytes) -> Any:
    if isinstance(stored, str):
        return json.loads(stored)
    return json.loads(zlib.decompress(stored))


class PackedJSON(UserDefinedType):
    """Colonne JSON dont la valeur peut être compressée."""

    cache_ok = True

    def get_col_spec(self, **_kwargs: Any) -> str:
        return "JSON"

    def bind_processor(self, _dialect: Any):
        def process(value: Any) -> Any:
            if value is None:
                return None
            return pack(value) if WRITE_PACKED else json.dumps(value)

        return process

    def result_processor(self, _dialect: Any, _coltype: Any):
        def process(stored: Any) -> Any:
            return None if stored is None else unpack(stored)

        return process
