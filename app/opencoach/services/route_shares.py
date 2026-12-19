"""Lien public d'un parcours : création, image de la carte, lecture."""

from __future__ import annotations

import hashlib
import secrets
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import PlannedRoute, RouteShare
from opencoach.security import SecretCipher, SecretCipherError

SHARE_PATH = "/api/share/routes/"
# Une carte de 1080 × 1350 en PNG pèse 1 à 2 Mo.
MAX_IMAGE_BYTES = 4 * 1024 * 1024
_PNG = b"\x89PNG\r\n\x1a\n"


class ShareImageError(ValueError):
    pass


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def share_path(token: str) -> str:
    return f"{SHARE_PATH}{token}"


def _share_of(db: Session, route_id: UUID) -> RouteShare | None:
    return db.scalar(select(RouteShare).where(RouteShare.route_id == route_id))


def current_share_path(db: Session, route: PlannedRoute) -> str | None:
    share = _share_of(db, route.id)
    if share is None:
        return None
    try:
        return share_path(SecretCipher.from_env().decrypt(share.token_encrypted))
    except SecretCipherError:
        return None


def share_route(db: Session, route: PlannedRoute, image: bytes) -> str:
    """Pose (ou remplace) l'image ; le lien existant reste le même."""

    if not image.startswith(_PNG):
        raise ShareImageError("L’image de la carte est illisible.")
    if len(image) > MAX_IMAGE_BYTES:
        raise ShareImageError("L’image de la carte est trop lourde.")
    share = _share_of(db, route.id)
    if share is not None:
        try:
            path = share_path(SecretCipher.from_env().decrypt(share.token_encrypted))
        except SecretCipherError:
            # Clé changée : nouveau jeton, l'ancien lien cesse de fonctionner.
            db.delete(share)
            db.flush()
            share = None
        else:
            share.image = image
            db.commit()
            return path
    token = secrets.token_urlsafe(24)
    db.add(RouteShare(
        route_id=route.id,
        athlete_profile_id=route.athlete_profile_id,
        token_hash=_hash(token),
        token_encrypted=SecretCipher.from_env().encrypt(token),
        image=image,
    ))
    db.commit()
    return share_path(token)


def delete_share(db: Session, route: PlannedRoute) -> None:
    share = _share_of(db, route.id)
    if share is not None:
        db.delete(share)
        db.commit()


def find_share(db: Session, token: str) -> tuple[RouteShare, PlannedRoute] | None:
    if not token or len(token) > 128:
        return None
    share = db.scalar(select(RouteShare).where(RouteShare.token_hash == _hash(token)))
    if share is None:
        return None
    route = db.get(PlannedRoute, share.route_id)
    return (share, route) if route is not None else None
