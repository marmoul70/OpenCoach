"""Routes d'authentification OpenCoach."""

from __future__ import annotations

import re
import time

from collections import defaultdict
from datetime import datetime, timezone
from uuid import UUID
from dataclasses import dataclass

from fastapi import (
    APIRouter,
    HTTPException,
    Request,
    Response,
)

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
)

from sqlalchemy import select

from opencoach.database.models.athlete_profile import (
    AthleteProfile,
)
from opencoach.database.models.user import User
from opencoach.database.session import SessionLocal
from opencoach.services import background
from opencoach.authentication.user_credentials import (
    generate_username,
    hash_pin,
    verify_user_pin,
)

from opencoach.authentication import (
    COOKIE_NAME,
    create_session_token,
    get_auth_settings,
)

from opencoach.email_service import (
    send_welcome_email_safely,
)


router = APIRouter(
    prefix="/api/auth",
    tags=[
        "authentication",
    ],
)


class RegisterRequest(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid"
    )

    first_name: str = Field(
        min_length=1,
        max_length=100,
    )

    last_name: str = Field(
        min_length=1,
        max_length=100,
    )

    email: str = Field(
        min_length=3,
        max_length=320,
    )

    pin: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
    )

    # Lien d'invitation : permet de créer un compte sans être admin.
    invitation_token: str | None = Field(
        default=None,
        max_length=200,
    )

    # Case « J'accepte… » cochée : consentement enregistré tout de suite.
    # Sans elle, l'écran d'acceptation s'affiche à la première ouverture.
    accept_terms: bool = False


class RegisterResponse(
    BaseModel
):
    username: str
    email: str


class LoginRequest(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid"
    )

    username: str = Field(
        min_length=3,
        max_length=32,
        pattern=r"^[A-Za-z0-9]+$",
    )

    pin: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
    )


class ChangePinRequest(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid"
    )

    current_pin: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
    )

    new_pin: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
    )


class ChangePinResponse(
    BaseModel
):
    changed: bool


class AccountResponse(
    BaseModel
):
    username: str
    email: str
    active: bool
    is_admin: bool = False
    created_at: str | None = None


class UpdateAccountRequest(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid"
    )

    email: str = Field(
        min_length=3,
        max_length=320,
    )


class SessionResponse(
    BaseModel
):
    authenticated: bool


@dataclass
class LoginState:
    failures: int = 0
    locked_until: float = 0


_login_states: dict[
    str,
    LoginState,
] = defaultdict(
    LoginState
)


# Verrou par compte, en plus du verrou par adresse : des essais venus de
# nombreuses adresses ne peuvent pas parcourir le million de PIN d'un compte.
# Même dictionnaire (clé « compte:<identifiant> »), donc vidé avec lui.
ACCOUNT_ATTEMPTS_FACTOR = 2
ACCOUNT_LOCK_FACTOR = 3
# Au-delà, les entrées sans verrou en cours sont oubliées.
MAX_LOGIN_STATES = 5000

# PIN fictif : un identifiant inconnu coûte le même calcul qu'un vrai,
# la durée de la réponse ne dit pas si le compte existe.
_DUMMY_PIN: tuple[str, str] | None = None


def _dummy_pin() -> tuple[str, str]:
    global _DUMMY_PIN
    if _DUMMY_PIN is None:
        from opencoach.authentication.user_credentials import hash_pin

        _DUMMY_PIN = hash_pin("000000")
    return _DUMMY_PIN


def _prune_login_states(now: float) -> None:
    if len(_login_states) <= MAX_LOGIN_STATES:
        return
    for key in [key for key, state in _login_states.items() if state.locked_until <= now]:
        _login_states.pop(key, None)


def _lock_message(state: LoginState, now: float) -> HTTPException:
    remaining = max(1, int(state.locked_until - now))
    return HTTPException(
        status_code=429,
        detail=f"Trop de tentatives. Réessayez dans {remaining} s.",
    )


_PROXYS_DE_CONFIANCE = frozenset(
    {
        "127.0.0.1",
        "::1",
    }
)


def _client_key(
    request: Request,
) -> str:
    """Identifie le client pour le verrouillage du PIN.

    L'en-tête CF-Connecting-IP n'est pris en compte que si la requête
    vient d'un proxy local (nginx). nginx le réécrit lui-même : il ne
    transmet la valeur de Cloudflare que pour le tunnel cloudflared
    local, et la remplace par l'adresse réelle pour un accès direct
    depuis le réseau local.
    """
    hote = request.client.host if request.client else None

    if hote in _PROXYS_DE_CONFIANCE:
        forwarded = request.headers.get(
            "cf-connecting-ip",
            "",
        ).strip()

        if forwarded:
            return forwarded

    return hote or "unknown"


@router.get("/setup-status")
def setup_status() -> dict[str, bool]:
    """Indique si OpenCoach attend encore son premier compte."""
    db = SessionLocal()
    try:
        has_users = db.scalar(select(User.id).limit(1)) is not None
        return {"needs_setup": not has_users}
    finally:
        db.close()


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=201,
)
def register(
    payload: RegisterRequest,
    request: Request,
) -> RegisterResponse:
    """Crée un compte.

    Le premier compte de l'instance est créé librement et devient
    administrateur. Ensuite, seul un administrateur connecté peut
    créer de nouveaux comptes : l'inscription publique est fermée.
    """

    db = SessionLocal()

    try:
        has_users = db.scalar(select(User.id).limit(1)) is not None

        invitation = None
        if has_users and payload.invitation_token:
            from opencoach.services.invitations import valid_invitation

            invitation = valid_invitation(db, payload.invitation_token)
            if invitation is None:
                raise HTTPException(
                    status_code=403,
                    detail="Cette invitation n'est plus valable : demande-en une nouvelle.",
                )
            if invitation.email != payload.email.strip().lower():
                raise HTTPException(
                    status_code=403,
                    detail="L'invitation est liée à une autre adresse e-mail.",
                )

        if has_users and invitation is None and not _session_user_is_admin(request, db):
            raise HTTPException(
                status_code=403,
                detail=(
                    "Les inscriptions se font sur invitation : "
                    "demande-en une depuis la page de connexion."
                ),
            )

        email = (
            payload.email
            .strip()
            .lower()
        )

        if not re.fullmatch(
            r"[^\s@]+@[^\s@]+\.[^\s@]+",
            email,
        ):
            raise HTTPException(
                status_code=422,
                detail=(
                    "Adresse e-mail invalide."
                ),
            )

        existing_email = db.scalar(
            select(User.id)
            .where(
                User.email
                == email
            )
        )

        if existing_email is not None:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Cette adresse e-mail "
                    "est déjà utilisée."
                ),
            )

        username = generate_username(
            db,
            first_name=(
                payload.first_name
            ),
            last_name=(
                payload.last_name
            ),
        )

        pin_hash, pin_salt = (
            hash_pin(
                payload.pin,
            )
        )

        user = User(
            email=email,
            username=username,
            pin_hash=pin_hash,
            pin_salt=pin_salt,
            active=True,
            is_admin=not has_users,
        )
        if payload.accept_terms:
            from opencoach.services.legal import TERMS_VERSION

            user.terms_version = TERMS_VERSION
            user.terms_accepted_at = datetime.now(timezone.utc).replace(tzinfo=None)

        profile = AthleteProfile(
            user=user,
            first_name=(
                payload.first_name
                .strip()
            ),
            last_name=(
                payload.last_name
                .strip()
            ),
        )

        db.add(
            profile,
        )

        if invitation is not None:
            db.flush()
            invitation.used_at = datetime.now(timezone.utc).replace(tzinfo=None)
            invitation.user_id = user.id

        db.commit()

        # Hors de la requête : le serveur d'e-mails peut mettre 20 s à répondre.
        background.run_later(
            send_welcome_email_safely,
            recipient_email=email,
            first_name=(
                payload.first_name
                .strip()
            ),
            username=username,
        )

        return RegisterResponse(
            username=username,
            email=email,
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "Impossible de créer "
                "le compte OpenCoach."
            ),
        ) from exc

    finally:
        db.close()


def _session_user_is_admin(
    request: Request,
    db,
) -> bool:
    """Indique si la requête vient d'un administrateur connecté."""

    session_user_id = getattr(request.state, "user_id", None)

    if not session_user_id:
        return False

    try:
        user_id = UUID(str(session_user_id))
    except ValueError:
        return False

    return bool(
        db.scalar(
            select(User.is_admin).where(
                User.id == user_id,
                User.active.is_(True),
            )
        )
    )


def _set_session_cookie(
    *,
    request: Request,
    response: Response,
    user_id: str | None,
    session_version: int = 0,
) -> None:
    token, max_age = (
        create_session_token(
            user_id,
            session_version,
        )
    )

    forwarded_proto = (
        request.headers
        .get("x-forwarded-proto", request.url.scheme)
        .split(",", 1)[0]
        .strip()
        .lower()
    )
    secure_cookie = forwarded_proto == "https"

    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=max_age,
        httponly=True,
        secure=secure_cookie,
        samesite="lax",
        path="/",
    )


@router.post(
    "/login",
    response_model=SessionResponse,
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
) -> SessionResponse:
    """Connexion normale par identifiant OpenCoach + PIN."""

    settings = (
        get_auth_settings()
    )

    key = _client_key(
        request
    )

    now = time.monotonic()
    _prune_login_states(now)

    username = (
        payload.username
        .strip()
        .lower()
    )
    account_key = f"compte:{username}"

    state = _login_states[key]
    account_state = _login_states[account_key]
    for current in (state, account_state):
        if current.locked_until > now:
            raise _lock_message(current, now)

    db = SessionLocal()

    try:
        user = db.scalar(
            select(User)
            .where(
                User.username
                == username
            )
        )

        if user is not None and user.pin_hash is not None and user.pin_salt is not None:
            valid_credentials = verify_user_pin(
                payload.pin,
                pin_hash=user.pin_hash,
                pin_salt=user.pin_salt,
            )
        else:
            dummy_hash, dummy_salt = _dummy_pin()
            verify_user_pin(payload.pin, pin_hash=dummy_hash, pin_salt=dummy_salt)
            valid_credentials = False

        if not valid_credentials:
            state.failures += 1
            if state.failures >= settings.max_attempts:
                state.failures = 0
                state.locked_until = now + settings.lock_seconds

            account_state.failures += 1
            if account_state.failures >= settings.max_attempts * ACCOUNT_ATTEMPTS_FACTOR:
                account_state.failures = 0
                account_state.locked_until = now + settings.lock_seconds * ACCOUNT_LOCK_FACTOR

            raise HTTPException(
                status_code=401,
                detail=(
                    "Identifiant ou code PIN incorrect."
                ),
            )

        assert user is not None

        if not user.active:
            raise HTTPException(
                status_code=403,
                detail=(
                    "Ce compte OpenCoach est désactivé."
                ),
            )

        _login_states.pop(
            key,
            None,
        )
        _login_states.pop(account_key, None)

        user.last_login_at = (
            datetime.now(
                timezone.utc,
            )
        )

        db.commit()

        _set_session_cookie(
            request=request,
            response=response,
            user_id=str(
                user.id
            ),
            session_version=user.session_version,
        )

        return SessionResponse(
            authenticated=True
        )

    except HTTPException:
        db.rollback()
        raise

    finally:
        db.close()


@router.post(
    "/change-pin",
    response_model=ChangePinResponse,
)
def change_pin(
    payload: ChangePinRequest,
    request: Request,
    response: Response,
) -> ChangePinResponse:
    """Modifie le PIN de l'utilisateur authentifié."""

    session_user_id = getattr(
        request.state,
        "user_id",
        None,
    )

    if not session_user_id:
        raise HTTPException(
            status_code=401,
            detail=(
                "Session utilisateur invalide."
            ),
        )

    try:
        user_id = UUID(
            session_user_id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=401,
            detail=(
                "Session utilisateur invalide."
            ),
        ) from exc

    if (
        payload.current_pin
        == payload.new_pin
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Le nouveau code PIN doit être "
                "différent de l'ancien."
            ),
        )

    db = SessionLocal()

    try:
        user = db.scalar(
            select(User)
            .where(
                User.id
                == user_id
            )
        )

        if user is None:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Compte utilisateur introuvable."
                ),
            )

        if (
            user.pin_hash is None
            or user.pin_salt is None
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Le compte ne possède pas "
                    "de code PIN configuré."
                ),
            )

        if not verify_user_pin(
            payload.current_pin,
            pin_hash=user.pin_hash,
            pin_salt=user.pin_salt,
        ):
            raise HTTPException(
                status_code=401,
                detail=(
                    "Code PIN actuel incorrect."
                ),
            )

        pin_hash, pin_salt = hash_pin(
            payload.new_pin,
        )

        user.pin_hash = pin_hash
        user.pin_salt = pin_salt

        # Un changement de PIN déconnecte les autres appareils ;
        # l'appareil courant reçoit un nouveau cookie.
        user.session_version += 1

        db.commit()

        _set_session_cookie(
            request=request,
            response=response,
            user_id=str(user.id),
            session_version=user.session_version,
        )

        return ChangePinResponse(
            changed=True,
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "Impossible de modifier "
                "le code PIN."
            ),
        ) from exc

    finally:
        db.close()


def _get_authenticated_user(
    request: Request,
    db,
) -> User:
    session_user_id = getattr(
        request.state,
        "user_id",
        None,
    )

    if not session_user_id:
        raise HTTPException(
            status_code=401,
            detail=(
                "Session utilisateur invalide."
            ),
        )

    try:
        user_id = UUID(
            session_user_id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=401,
            detail=(
                "Session utilisateur invalide."
            ),
        ) from exc

    user = db.scalar(
        select(User)
        .where(
            User.id
            == user_id
        )
    )

    if user is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Compte utilisateur introuvable."
            ),
        )

    return user


@router.get(
    "/account",
    response_model=AccountResponse,
)
def get_account(
    request: Request,
) -> AccountResponse:
    """Retourne les informations du compte connecté."""

    db = SessionLocal()

    try:
        user = _get_authenticated_user(
            request,
            db,
        )

        if not user.username:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Le compte ne possède pas "
                    "d'identifiant OpenCoach."
                ),
            )

        return AccountResponse(
            username=user.username,
            email=user.email,
            active=user.active,
            is_admin=user.is_admin,
            created_at=user.created_at.date().isoformat() if user.created_at else None,
        )

    finally:
        db.close()


@router.patch(
    "/account",
    response_model=AccountResponse,
)
def update_account(
    payload: UpdateAccountRequest,
    request: Request,
) -> AccountResponse:
    """Modifie les informations éditables du compte."""

    email = (
        payload.email
        .strip()
        .lower()
    )

    if not re.fullmatch(
        r"[^\s@]+@[^\s@]+\.[^\s@]+",
        email,
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Adresse e-mail invalide."
            ),
        )

    db = SessionLocal()

    try:
        user = _get_authenticated_user(
            request,
            db,
        )

        existing = db.scalar(
            select(User.id)
            .where(
                User.email
                == email,
                User.id
                != user.id,
            )
        )

        if existing is not None:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Cette adresse e-mail "
                    "est déjà utilisée."
                ),
            )

        user.email = email

        db.commit()
        db.refresh(
            user,
        )

        if not user.username:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Le compte ne possède pas "
                    "d'identifiant OpenCoach."
                ),
            )

        return AccountResponse(
            username=user.username,
            email=user.email,
            active=user.active,
            is_admin=user.is_admin,
            created_at=user.created_at.date().isoformat() if user.created_at else None,
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "Impossible de modifier "
                "le compte OpenCoach."
            ),
        ) from exc

    finally:
        db.close()


@router.get(
    "/session",
    response_model=SessionResponse,
)
def session(
    request: Request,
) -> SessionResponse:
    # Le middleware n'injecte l'utilisateur que pour une session
    # valide et non révoquée.
    authenticated = bool(
        getattr(request.state, "user_id", None)
    )

    if not authenticated:
        raise HTTPException(
            status_code=401,
            detail=(
                "Authentification requise."
            ),
        )

    return SessionResponse(
        authenticated=True
    )


@router.post(
    "/logout",
    response_model=SessionResponse,
)
def logout(
    response: Response,
) -> SessionResponse:
    response.delete_cookie(
        COOKIE_NAME,
        path="/",
        httponly=True,
        samesite="lax",
    )

    return SessionResponse(
        authenticated=False
    )


@router.post(
    "/logout-all",
    response_model=SessionResponse,
)
def logout_all(
    request: Request,
    response: Response,
) -> SessionResponse:
    """Déconnecte le compte de tous ses appareils."""

    db = SessionLocal()

    try:
        user = _get_authenticated_user(
            request,
            db,
        )

        user.session_version += 1

        db.commit()

    except HTTPException:
        db.rollback()
        raise

    finally:
        db.close()

    return logout(response)
