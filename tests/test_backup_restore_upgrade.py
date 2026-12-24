"""Restaurer une sauvegarde d'une version plus ancienne : la copie est mise à niveau."""

import sqlite3
import subprocess
import sys

import pytest
from alembic.script import ScriptDirectory

from opencoach.backup.restore import (
    MIGRATIONS_DIRECTORY,
    PROJECT_ROOT,
    is_older_revision,
    upgrade_imported_database,
)


def _revisions() -> tuple[str, str]:
    script = ScriptDirectory(str(MIGRATIONS_DIRECTORY))
    head = script.get_current_head()
    parent = script.get_revision(head).down_revision
    return head, parent


def _revision_of(path) -> str:
    with sqlite3.connect(path) as connection:
        return connection.execute("select version_num from alembic_version").fetchone()[0]


def test_revision_plus_ancienne_reconnue():
    head, parent = _revisions()
    assert is_older_revision(parent, head)
    assert not is_older_revision(head, parent)
    assert not is_older_revision("revisioninconnue", head)


def test_copie_mise_a_niveau(tmp_path, monkeypatch):
    head, parent = _revisions()
    database = tmp_path / "import.db"
    monkeypatch.setenv("OPENCOACH_DATABASE_URL", f"sqlite:///{database}")
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", str(PROJECT_ROOT / "alembic.ini"), "upgrade", parent],
        cwd=PROJECT_ROOT, check=True, capture_output=True,
    )
    assert _revision_of(database) == parent
    upgrade_imported_database(database, imported_revision=parent, target_revision=head)
    assert _revision_of(database) == head


def test_sauvegarde_plus_recente_refusee(tmp_path):
    head, _ = _revisions()
    with pytest.raises(ValueError, match="version plus récente"):
        upgrade_imported_database(tmp_path / "x.db", imported_revision="revisioninconnue", target_revision=head)
