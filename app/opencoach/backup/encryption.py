"""Chiffrement des copies de sauvegarde envoyées hors de la machine (NAS).

Une archive contient la base de tous les comptes **et** le ``.env`` (clé secrète
comprise) : sur un NAS partagé, elle doit être illisible sans la phrase secrète
choisie par l'administrateur, qu'il garde ailleurs que sur la VM (une nouvelle
machine n'aura pas la clé d'OpenCoach).

Format ``.zip.enc`` (version 1) :

- en-tête : ``OCENC1\\n\\0``, puis log2(N), r, p de scrypt (un octet chacun), sel
  de 16 octets et préfixe de nonce de 7 octets ;
- morceaux de 1 Mio chiffrés en AES-256-GCM, chacun précédé de sa longueur
  (4 octets) ; nonce = préfixe + numéro du morceau (4 octets) + drapeau « dernier »
  (1 octet), en-tête en données associées. Un morceau retiré, déplacé ou une fin
  coupée rend le fichier illisible (construction STREAM).
"""

from __future__ import annotations

import io
import os
import struct
from pathlib import Path
from typing import BinaryIO

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

MAGIC = b"OCENC1\n\0"
SUFFIX = ".enc"
MIN_PASSPHRASE = 12
CHUNK = 1024 * 1024
_N_LOG2, _R, _P = 15, 8, 1
_HEADER = len(MAGIC) + 3 + 16 + 7


class BackupDecryptionError(ValueError):
    """Phrase secrète fausse ou fichier abîmé (message pour l'écran)."""


def check_passphrase(passphrase: str) -> str:
    value = passphrase or ""
    if len(value.strip()) < MIN_PASSPHRASE:
        raise ValueError(f"La phrase secrète doit faire au moins {MIN_PASSPHRASE} caractères.")
    return value


def is_encrypted(head: bytes) -> bool:
    return head.startswith(MAGIC)


def _key(passphrase: str, salt: bytes, n_log2: int, r: int, p: int) -> bytes:
    if not 10 <= n_log2 <= 20 or not 1 <= r <= 16 or not 1 <= p <= 4:
        raise BackupDecryptionError("Fichier chiffré illisible (réglages inconnus).")
    return Scrypt(salt=salt, length=32, n=2**n_log2, r=r, p=p).derive(passphrase.encode("utf-8"))


def _nonce(prefix: bytes, index: int, last: bool) -> bytes:
    return prefix + struct.pack(">I", index) + (b"\1" if last else b"\0")


def encrypt_stream(source: BinaryIO, target: BinaryIO, passphrase: str) -> None:
    check_passphrase(passphrase)
    salt, prefix = os.urandom(16), os.urandom(7)
    header = MAGIC + bytes([_N_LOG2, _R, _P]) + salt + prefix
    cipher = AESGCM(_key(passphrase, salt, _N_LOG2, _R, _P))
    target.write(header)
    index = 0
    chunk = source.read(CHUNK)
    while True:
        following = source.read(CHUNK)
        last = not following
        if index >= 2**32 - 1:
            raise ValueError("Fichier trop gros pour être chiffré.")
        sealed = cipher.encrypt(_nonce(prefix, index, last), chunk, header)
        target.write(struct.pack(">I", len(sealed)) + sealed)
        if last:
            return
        chunk, index = following, index + 1


def decrypt_stream(source: BinaryIO, target: BinaryIO, passphrase: str) -> None:
    header = source.read(_HEADER)
    if len(header) < _HEADER or not is_encrypted(header):
        raise BackupDecryptionError("Ce fichier n'est pas une sauvegarde chiffrée par OpenCoach.")
    n_log2, r, p = header[len(MAGIC)], header[len(MAGIC) + 1], header[len(MAGIC) + 2]
    salt = header[len(MAGIC) + 3:len(MAGIC) + 19]
    prefix = header[len(MAGIC) + 19:]
    cipher = AESGCM(_key(passphrase, salt, n_log2, r, p))
    index = 0
    while True:
        size_bytes = source.read(4)
        if len(size_bytes) < 4:
            raise BackupDecryptionError("Sauvegarde chiffrée incomplète (fin coupée).")
        (size,) = struct.unpack(">I", size_bytes)
        sealed = source.read(size)
        if len(sealed) != size or size > CHUNK + 16:
            raise BackupDecryptionError("Sauvegarde chiffrée incomplète (fin coupée).")
        # Le drapeau « dernier » n'est pas écrit en clair : on essaie les deux.
        for last in (False, True):
            try:
                plain = cipher.decrypt(_nonce(prefix, index, last), sealed, header)
                break
            except InvalidTag:
                continue
        else:
            if index == 0:
                raise BackupDecryptionError("Phrase secrète incorrecte, ou fichier abîmé.")
            raise BackupDecryptionError("Sauvegarde chiffrée abîmée.")
        target.write(plain)
        if last:
            if source.read(1):
                raise BackupDecryptionError("Sauvegarde chiffrée abîmée (données en trop).")
            return
        index += 1


def encrypt_file(source: Path, target: Path, passphrase: str) -> Path:
    temporary = target.with_name(f".{target.name}.partiel")
    try:
        previous = os.umask(0o077)
        try:
            with source.open("rb") as plain, temporary.open("wb") as sealed:
                encrypt_stream(plain, sealed, passphrase)
        finally:
            os.umask(previous)
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
    return target


def decrypt_bytes(data: bytes, passphrase: str) -> bytes:
    output = io.BytesIO()
    decrypt_stream(io.BytesIO(data), output, passphrase)
    return output.getvalue()
