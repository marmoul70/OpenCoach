"""Suppression définitive d'un compte et de toutes ses données.

On part de la ligne ``users`` et on suit les clés étrangères des
modèles : chaque table dépendante supprime les lignes qui pointent vers
des lignes déjà retenues (profil, sorties, séances…). Les suppressions
se font des tables les plus dépendantes vers le compte, ce qui respecte
les contraintes ``PRAGMA foreign_keys=ON``.
"""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import false, or_, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401  (toutes les tables)
from opencoach.database.base import Base


def delete_account(db: Session, user_id: UUID) -> int:
    """Supprime le compte et ses données ; renvoie le nombre de lignes effacées."""

    users = Base.metadata.tables["users"]
    clauses = {"users": users.c.id == user_id}
    ordered = list(Base.metadata.sorted_tables)

    for table in ordered:
        if table.name == "users":
            continue
        conditions = [
            foreign_key.parent.in_(
                select(foreign_key.column).where(clauses[foreign_key.column.table.name])
            )
            for foreign_key in table.foreign_keys
            if foreign_key.column.table.name in clauses
            and foreign_key.column.table.name != table.name
        ]
        if conditions:
            clauses[table.name] = or_(*conditions)

    deleted = 0
    for table in reversed(ordered):
        clause = clauses.get(table.name)
        if clause is None or clause is false():
            continue
        deleted += db.execute(table.delete().where(clause)).rowcount or 0
    db.commit()
    return deleted
