#!/usr/bin/env bash

# Change la version d'OpenCoach partout où elle est déclarée.
# Usage : set-version.sh 1.2.3

set -Eeuo pipefail

PROJECT_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
VERSION="${1:-}"

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage : set-version.sh MAJEUR.MINEUR.CORRECTIF" >&2
  exit 1
fi

python3 - "$PROJECT_ROOT" "$VERSION" <<'PYTHON'
import re
import sys
from pathlib import Path

root, version = Path(sys.argv[1]), sys.argv[2]


def replace(name: str, pattern: str, count: int) -> None:
    path = root / name
    text, found = re.subn(pattern, rf"\g<1>{version}\g<2>", path.read_text(encoding="utf-8"), count=count, flags=re.M)
    if found != count:
        raise SystemExit(f"ERREUR : version introuvable dans {name}.")
    path.write_text(text, encoding="utf-8")


(root / "VERSION").write_text(f"{version}\n", encoding="utf-8")
replace("pyproject.toml", r'^(version = ")[^"]+(")', 1)
replace("frontend/package.json", r'^(  "version": ")[^"]+(")', 1)
# L'en-tête du verrou, puis le paquet racine : toujours les deux premières.
replace("frontend/package-lock.json", r'^(\s+"version": ")[^"]+(")', 2)
PYTHON

"$PROJECT_ROOT/scripts/maintenance/check-version-consistency.sh"
