"""Déchiffre une copie de sauvegarde du NAS (``opencoach-….zip.enc``) en archive ZIP.

Utile sans OpenCoach en marche ; sinon, l'écran de restauration accepte
directement le fichier chiffré et demande la phrase secrète.

    python -m opencoach.commands.decrypt_backup opencoach-2026-12-25_023345.zip.enc
"""

from __future__ import annotations

import getpass
import sys
from pathlib import Path

from opencoach.backup.encryption import SUFFIX, BackupDecryptionError, decrypt_stream


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) not in (1, 2):
        print("Usage : python -m opencoach.commands.decrypt_backup <fichier.zip.enc> [fichier.zip]")
        return 2
    source = Path(args[0])
    target = Path(args[1]) if len(args) == 2 else source.with_name(source.name.removesuffix(SUFFIX))
    if target == source or target.exists():
        print(f"{target} existe déjà : donne un autre nom de fichier.")
        return 2
    passphrase = getpass.getpass("Phrase secrète de la sauvegarde : ")
    try:
        with source.open("rb") as sealed:
            with target.open("xb") as plain:
                try:
                    decrypt_stream(sealed, plain, passphrase)
                except BackupDecryptionError:
                    plain.close()
                    target.unlink(missing_ok=True)
                    raise
    except (BackupDecryptionError, OSError) as exc:
        print(f"Échec : {exc}")
        return 1
    print(f"Archive déchiffrée : {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
