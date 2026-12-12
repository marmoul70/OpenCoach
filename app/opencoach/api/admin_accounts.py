"""Gestion des comptes par l'administrateur de l'instance.

La création passe par `POST /api/auth/register` (réservé à l'admin une
fois l'instance installée). Ces routes listent les comptes, les
désactivent ou les réactivent, définissent un nouveau PIN, modifient
l'identité d'un compte, donnent ou retirent le droit administrateur, ou
suppriment un compte avec toutes ses données.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.authentication.user_credentials import hash_pin
from opencoach.database.models.user import User
from opencoach.database.session import get_db


router = APIRouter(
    prefix="/api/admin/accounts",
    tags=["admin"],
)


class AdminAccountResponse(BaseModel):
    id: UUID
    username: str | None
    email: str
    first_name: str | None
    last_name: str | None
    active: bool
    is_admin: bool
    is_self: bool
    created_at: datetime
    last_login_at: datetime | None


class UpdateAccountStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    active: bool


class UpdateAdminRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_admin: bool


class UpdateAccountRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9]+$")


class ResetPinRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


def _response(user: User, admin_id: UUID) -> AdminAccountResponse:
    profile = user.athlete_profile
    return AdminAccountResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        first_name=profile.first_name if profile else None,
        last_name=profile.last_name if profile else None,
        active=user.active,
        is_admin=user.is_admin,
        is_self=user.id == admin_id,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


def _other_user(db: Session, admin_id: UUID, user_id: UUID) -> User:
    if user_id == admin_id:
        raise HTTPException(
            status_code=409,
            detail="Modifie ton propre compte depuis ton profil.",
        )
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Compte introuvable.")
    return user


@router.get("", response_model=list[AdminAccountResponse])
def list_accounts(
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminAccountResponse]:
    users = db.scalars(select(User).order_by(User.created_at.asc())).all()
    return [_response(user, admin_id) for user in users]


@router.patch("/{user_id}", response_model=AdminAccountResponse)
def update_account_status(
    user_id: UUID,
    payload: UpdateAccountStatusRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAccountResponse:
    """Désactive (sessions révoquées) ou réactive un compte."""

    user = _other_user(db, admin_id, user_id)
    if user.active != payload.active:
        user.active = payload.active
        if not payload.active:
            user.session_version += 1
        db.commit()
    return _response(user, admin_id)


@router.put("/{user_id}/admin", response_model=AdminAccountResponse)
def update_admin_right(
    user_id: UUID,
    payload: UpdateAdminRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAccountResponse:
    """Donne ou retire le droit administrateur à un autre compte.

    Personne ne peut se le retirer à soi-même : il reste toujours au
    moins un administrateur.
    """

    user = _other_user(db, admin_id, user_id)
    if payload.is_admin and not user.active:
        raise HTTPException(
            status_code=409,
            detail="Réactive ce compte avant de le rendre administrateur.",
        )
    user.is_admin = payload.is_admin
    db.commit()
    return _response(user, admin_id)


@router.post("/{user_id}/pin", response_model=AdminAccountResponse)
def reset_pin(
    user_id: UUID,
    payload: ResetPinRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAccountResponse:
    """Nouveau PIN choisi par l'admin ; les sessions ouvertes sont révoquées."""

    user = _other_user(db, admin_id, user_id)
    user.pin_hash, user.pin_salt = hash_pin(payload.pin)
    user.session_version += 1
    db.commit()
    return _response(user, admin_id)


@router.put("/{user_id}", response_model=AdminAccountResponse)
def update_account(
    user_id: UUID,
    payload: UpdateAccountRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAccountResponse:
    """Modifie le nom, l'e-mail et l'identifiant de connexion d'un compte."""

    user = _other_user(db, admin_id, user_id)
    email = payload.email.strip().lower()
    username = payload.username.strip().lower()
    taken = db.scalar(
        select(User.id).where(
            User.id != user.id,
            (User.email == email) | (User.username == username),
        )
    )
    if taken is not None:
        raise HTTPException(
            status_code=409,
            detail="Cet e-mail ou cet identifiant est déjà utilisé.",
        )
    user.email = email
    user.username = username
    if user.athlete_profile is not None:
        user.athlete_profile.first_name = payload.first_name.strip()
        user.athlete_profile.last_name = payload.last_name.strip()
    db.commit()
    return _response(user, admin_id)


@router.delete("/{user_id}", status_code=204)
def delete_account(
    user_id: UUID,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    """Supprime définitivement le compte et toutes ses données."""
    from opencoach.services.account_deletion import delete_account as erase

    user = _other_user(db, admin_id, user_id)
    if user.is_admin:
        raise HTTPException(
            status_code=409,
            detail="Retire d'abord le droit administrateur de ce compte.",
        )
    db.expunge_all()
    erase(db, user_id)
