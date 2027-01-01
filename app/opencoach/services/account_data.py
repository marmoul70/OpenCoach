"""Données d'un compte : les retrouver toutes, les exporter, les effacer.

On part de la ligne ``users`` et on suit les clés étrangères des modèles :
chaque table dépendante retient les lignes qui pointent vers des lignes déjà
retenues (profil, sorties, séances…). Même parcours pour l'export (droit
d'accès et de portabilité) et pour la suppression (droit à l'effacement).
"""

from __future__ import annotations

import base64
import json
import zipfile
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session
from sqlalchemy.sql.elements import ColumnElement

from opencoach.database import models  # noqa: F401  (toutes les tables)
from opencoach.database.base import Base

# Jamais exportés : secrets et empreintes, inutiles à l'athlète et dangereux hors du serveur.
SECRET_COLUMNS = {
    "pin_hash", "pin_salt", "password_hash", "session_version", "token_hash", "token_encrypted", "encrypted_secret",
}
# Fichiers rangés à part dans l'archive (déchiffrés s'il le faut).
FILE_COLUMNS = {
    ("athlete_document_files", "data_encrypted"): True,
    ("purchase_proofs", "data_encrypted"): True,
    ("pps_certificates", "data"): False,
    ("route_shares", "image"): False,
}
EXTENSIONS = {"application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic"}

README = """Tes données OpenCoach
=====================

Exportées le {when}.

- Un fichier JSON par sorte de données (sorties, séances, courses, ressentis…),
  une ligne de la base par objet. Les dates sont à l'heure de Paris sauf mention « Z ».
- documents/ : les photos et PDF de tes documents (pièce d'identité, licence, PPS)
  et les factures de ton matériel.
- images/ : les images de tes parcours partagés.

Les secrets (code PIN, jetons des services reliés) ne sont jamais exportés.
Garde cette archive en lieu sûr : elle contient des données de santé et tes papiers.
"""


def account_clauses(user_id: UUID) -> dict[str, ColumnElement[bool]]:
    """Pour chaque table concernée, la condition qui retient les lignes du compte."""

    users = Base.metadata.tables["users"]
    clauses: dict[str, ColumnElement[bool]] = {"users": users.c.id == user_id}
    for table in Base.metadata.sorted_tables:
        if table.name == "users":
            continue
        conditions = [
            foreign_key.parent.in_(select(foreign_key.column).where(clauses[foreign_key.column.table.name]))
            for foreign_key in table.foreign_keys
            if foreign_key.column.table.name in clauses and foreign_key.column.table.name != table.name
        ]
        if conditions:
            clauses[table.name] = or_(*conditions)
    return clauses


def delete_account(db: Session, user_id: UUID) -> int:
    """Supprime le compte et ses données ; renvoie le nombre de lignes effacées."""

    users = Base.metadata.tables["users"]
    email = db.execute(select(users.c.email).where(users.c.id == user_id)).scalar_one_or_none()
    clauses = account_clauses(user_id)
    deleted = 0
    for table in reversed(Base.metadata.sorted_tables):
        clause = clauses.get(table.name)
        if clause is not None:
            deleted += db.execute(table.delete().where(clause)).rowcount or 0
    # Sans clé étrangère : l'invitation qui a créé le compte et la demande qui l'a précédée
    # portent son adresse e-mail.
    invitations = Base.metadata.tables["invitations"]
    deleted += db.execute(invitations.delete().where(invitations.c.user_id == user_id)).rowcount or 0
    if email:
        requests = Base.metadata.tables["invitation_requests"]
        deleted += db.execute(requests.delete().where(requests.c.email == email)).rowcount or 0
    db.commit()
    return deleted


def _plain(value):
    if isinstance(value, UUID | Decimal):
        return str(value)
    if isinstance(value, datetime | date | time):
        return value.isoformat()
    if isinstance(value, bytes):
        return base64.b64encode(value).decode()
    return value


def export_account(db: Session, user_id: UUID, target: Path, *, cipher=None, now: datetime | None = None) -> int:
    """Écrit l'archive ZIP des données du compte ; renvoie le nombre d'objets exportés."""

    when = (now or datetime.now()).strftime("%d/%m/%Y à %H h %M")
    count = 0
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("LISEZMOI.txt", README.format(when=when))
        for table_name, clause in account_clauses(user_id).items():
            table = Base.metadata.tables[table_name]
            rows = []
            for row in db.execute(table.select().where(clause)).mappings():
                item = {}
                for column, value in row.items():
                    if column in SECRET_COLUMNS or column.startswith("encrypted_"):
                        continue
                    if (table_name, column) in FILE_COLUMNS:
                        _write_file(archive, table_name, row, value, decrypt=FILE_COLUMNS[(table_name, column)], cipher=cipher)
                        continue
                    if table_name == "athlete_documents" and column == "fields_encrypted":
                        item["fields"] = _document_fields(value, cipher)
                        continue
                    item[column] = _plain(value)
                rows.append(item)
            if rows:
                count += len(rows)
                archive.writestr(f"{table_name}.json", json.dumps(rows, ensure_ascii=False, indent=1))
    return count


def _document_fields(value: bytes, cipher) -> dict | None:
    if cipher is None or not value:
        return None
    try:
        return json.loads(cipher.decrypt_bytes(value))
    except Exception:  # noqa: BLE001 - une clé changée ne bloque pas l'export
        return None


def _write_file(archive, table_name, row, value, *, decrypt, cipher) -> None:
    if not value:
        return
    if decrypt:
        if cipher is None:
            return
        try:
            value = cipher.decrypt_bytes(value)
        except Exception:  # noqa: BLE001
            return
    if table_name == "route_shares":
        archive.writestr(f"images/parcours-{row['route_id']}.png", value)
        return
    extension = EXTENSIONS.get(row.get("content_type") or "", "bin")
    if table_name == "athlete_document_files":
        label = f"{row.get('side', 'fichier')}-{row['id']}"
    else:
        label = f"facture-{row['id']}" if table_name == "purchase_proofs" else "pps"
    archive.writestr(f"documents/{label}.{extension}", value)
