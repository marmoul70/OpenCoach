"""Copies du NAS chiffrées par une phrase secrète (format .zip.enc)."""

import base64
import io
import os

import pytest
from fastapi import HTTPException

from opencoach.backup import encryption
from opencoach.backup.encryption import BackupDecryptionError, decrypt_bytes, encrypt_file, encrypt_stream

PHRASE = "cheval agrafe batterie correcte"


def _sealed(data: bytes, phrase: str = PHRASE) -> bytes:
    output = io.BytesIO()
    encrypt_stream(io.BytesIO(data), output, phrase)
    return output.getvalue()


@pytest.mark.parametrize("size", [0, 10, encryption.CHUNK, encryption.CHUNK * 2 + 5])
def test_aller_retour(size):
    data = os.urandom(size)
    sealed = _sealed(data)
    assert encryption.is_encrypted(sealed[:16])
    assert data[:64] not in sealed or size == 0
    assert decrypt_bytes(sealed, PHRASE) == data


def test_mauvaise_phrase():
    with pytest.raises(BackupDecryptionError, match="incorrecte"):
        decrypt_bytes(_sealed(b"secret"), "une autre phrase longue")


def test_fin_coupee_ou_morceau_retire():
    data = os.urandom(encryption.CHUNK * 2 + 5)
    sealed = _sealed(data)
    with pytest.raises(BackupDecryptionError):
        decrypt_bytes(sealed[:-10], PHRASE)
    # Dernier morceau retiré entièrement : la fin manque.
    header = len(encryption.MAGIC) + 26
    first = int.from_bytes(sealed[header:header + 4], "big") + 4
    second = int.from_bytes(sealed[header + first:header + first + 4], "big") + 4
    with pytest.raises(BackupDecryptionError, match="coupée"):
        decrypt_bytes(sealed[:header + first + second], PHRASE)


def test_octet_modifie():
    sealed = bytearray(_sealed(os.urandom(5000)))
    sealed[-20] ^= 1
    with pytest.raises(BackupDecryptionError):
        decrypt_bytes(bytes(sealed), PHRASE)


def test_phrase_trop_courte():
    with pytest.raises(ValueError, match="12"):
        _sealed(b"x", "court")


def test_fichier_chiffre_en_600(tmp_path):
    source = tmp_path / "opencoach-2026-12-25_023345.zip"
    source.write_bytes(b"archive")
    target = encrypt_file(source, tmp_path / (source.name + ".enc"), PHRASE)
    assert oct(target.stat().st_mode & 0o777) == "0o600"
    assert not list(tmp_path.glob(".*partiel"))


def test_commande_de_dechiffrement(tmp_path, monkeypatch):
    from opencoach.commands import decrypt_backup

    source = tmp_path / "opencoach-2026-12-25_023345.zip"
    source.write_bytes(b"archive")
    sealed = encrypt_file(source, tmp_path / "copie.zip.enc", PHRASE)
    monkeypatch.setattr(decrypt_backup.getpass, "getpass", lambda _prompt: "mauvaise phrase longue")
    assert decrypt_backup.main([str(sealed)]) == 1
    assert not (tmp_path / "copie.zip").exists()
    monkeypatch.setattr(decrypt_backup.getpass, "getpass", lambda _prompt: PHRASE)
    assert decrypt_backup.main([str(sealed)]) == 0
    assert (tmp_path / "copie.zip").read_bytes() == b"archive"
    # Un fichier existant n'est jamais écrasé.
    assert decrypt_backup.main([str(sealed)]) == 2


def test_restauration_d_une_copie_chiffree():
    from opencoach.api.backups import PASSPHRASE_REQUIRED, _decrypted_upload

    plain = b"PK\x03\x04 archive"
    assert _decrypted_upload(plain, None) == plain
    sealed = _sealed(plain)
    with pytest.raises(HTTPException) as missing:
        _decrypted_upload(sealed, None)
    assert missing.value.detail == PASSPHRASE_REQUIRED
    with pytest.raises(HTTPException, match="incorrecte"):
        _decrypted_upload(sealed, base64.b64encode("autre phrase longue".encode()).decode())
    assert _decrypted_upload(sealed, base64.b64encode(PHRASE.encode()).decode()) == plain
    # Phrase avec accents : passée en base64.
    accents = "épreuve à l'aube, Noël"
    assert _decrypted_upload(_sealed(plain, accents), base64.b64encode(accents.encode()).decode()) == plain


def test_retention_des_copies_chiffrees(tmp_path):
    from datetime import datetime, timezone

    from opencoach.backup.export import FolderTarget, export_to

    nas = tmp_path / "nas"
    nas.mkdir()
    (nas / "opencoach-2026-01-01_030000.zip.enc").write_bytes(b"vieux")
    (nas / "autre-fichier.enc").write_bytes(b"garde")
    archive = tmp_path / "opencoach-2026-12-25_023345.zip.enc"
    archive.write_bytes(b"neuf")
    result = export_to(FolderTarget(nas), archive, retention_days=30, now=datetime(2026, 12, 25, tzinfo=timezone.utc))
    assert result.deleted == 1
    assert sorted(path.name for path in nas.iterdir()) == ["autre-fichier.enc", archive.name]
