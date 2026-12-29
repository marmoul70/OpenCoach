"""Invitations : demande depuis la page de connexion, invitation envoyée par un administrateur.

Une demande prévient les administrateurs (notification ``invitation_requests``).
Une invitation = un lien à usage unique, valable 7 jours, envoyé par e-mail si
un serveur d'e-mails est réglé (sinon l'administrateur copie le lien). Seule
l'empreinte du jeton est gardée. Le compte ne peut être créé qu'avec l'adresse
invitée.
"""

from __future__ import annotations

import hashlib
import logging
import re
import secrets
import threading
import time as clock
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Invitation, InvitationRequest, User

INVITATION_DAYS = 7
REQUESTS_KIND = "invitation_requests"
ADMIN_URL = "/admin?section=invitations"
EMAIL_PATTERN = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+")

# Garde-fou contre les robots : 3 demandes par heure et par adresse IP, 40 par jour en tout.
_PER_IP_HOUR = 3
_PER_DAY = 40
_recent: dict[str, deque[float]] = {}
_all_recent: deque[float] = deque()
_lock = threading.Lock()

logger = logging.getLogger(__name__)


class InvitationError(ValueError):
    """Demande ou invitation refusée (message pour l'écran)."""


class TooManyRequestsError(InvitationError):
    pass


@dataclass(frozen=True, slots=True)
class CreatedInvitation:
    invitation: Invitation
    link: str
    mail_sent: bool
    mail_error: str | None


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def clean_email(value: str) -> str:
    email = (value or "").strip().lower()
    if len(email) > 255 or not EMAIL_PATTERN.fullmatch(email):
        raise InvitationError("Adresse e-mail invalide.")
    return email


def _clean_name(value: str, label: str) -> str:
    text = " ".join((value or "").split())
    if not text or len(text) > 100:
        raise InvitationError(f"{label} obligatoire (100 caractères au plus).")
    return text


def reset_rate_limit() -> None:
    with _lock:
        _recent.clear()
        _all_recent.clear()


def _check_rate(ip: str) -> None:
    now = clock.monotonic()
    with _lock:
        hits = _recent.setdefault(ip, deque())
        while hits and now - hits[0] > 3600:
            hits.popleft()
        while _all_recent and now - _all_recent[0] > 86400:
            _all_recent.popleft()
        if len(hits) >= _PER_IP_HOUR or len(_all_recent) >= _PER_DAY:
            raise TooManyRequestsError("Trop de demandes pour le moment : réessaie plus tard.")
        hits.append(now)
        _all_recent.append(now)


def request_invitation(
    db: Session, *, first_name: str, last_name: str, email: str, message: str | None, ip: str
) -> None:
    """Enregistre la demande et prévient les admins. Ne dit jamais si l'adresse a déjà un compte."""

    first = _clean_name(first_name, "Prénom")
    last = _clean_name(last_name, "Nom")
    address = clean_email(email)
    note = " ".join((message or "").split())[:500] or None
    _check_rate(ip)
    if db.scalar(select(User.id).where(User.email == address)) is not None:
        return
    pending = db.scalar(
        select(InvitationRequest).where(InvitationRequest.email == address, InvitationRequest.status == "pending")
    )
    if pending is not None:
        pending.first_name, pending.last_name, pending.message = first, last, note or pending.message
        db.commit()
        return
    db.add(InvitationRequest(first_name=first, last_name=last, email=address, message=note))
    db.commit()
    _notify_admins(db, f"{first} {last}")


def _notify_admins(db: Session, name: str) -> None:
    from opencoach.services import background
    from opencoach.services.notification_preferences import notification_enabled

    admins = db.scalars(select(User.id).where(User.is_admin.is_(True), User.active.is_(True))).all()
    for admin_id in admins:
        if not notification_enabled(db, admin_id, REQUESTS_KIND):
            continue
        # Envoi hors de la requête (page publique : réponse immédiate au visiteur).
        background.notify_later(
            db,
            user_id=admin_id,
            title="Nouvelle demande d'invitation",
            body=f"{name} aimerait rejoindre OpenCoach. Réponds depuis Administration → Invitations.",
            url=ADMIN_URL,
            kind=REQUESTS_KIND,
            category="system",
        )


def create_invitation(
    db: Session,
    *,
    admin_id: UUID,
    email: str,
    first_name: str = "",
    last_name: str = "",
    request_id: UUID | None = None,
    base_url: str,
    now: datetime | None = None,
) -> CreatedInvitation:
    current = now or _now()
    request = db.get(InvitationRequest, request_id) if request_id else None
    if request_id and request is None:
        raise InvitationError("Demande introuvable.")
    address = clean_email(request.email if request else email)
    if db.scalar(select(User.id).where(User.email == address)) is not None:
        raise InvitationError("Cette adresse a déjà un compte.")
    first = (request.first_name if request else " ".join((first_name or "").split()))[:100]
    last = (request.last_name if request else " ".join((last_name or "").split()))[:100]
    # Une seule invitation valable par adresse : l'ancien lien ne marche plus.
    for old in db.scalars(
        select(Invitation).where(Invitation.email == address, Invitation.used_at.is_(None), Invitation.revoked_at.is_(None))
    ):
        old.revoked_at = current
    token = secrets.token_urlsafe(32)
    invitation = Invitation(
        email=address, first_name=first, last_name=last, token_hash=token_hash(token), created_by=admin_id,
        request_id=request.id if request else None, created_at=current,
        expires_at=current + timedelta(days=INVITATION_DAYS),
    )
    db.add(invitation)
    if request is not None:
        request.status, request.handled_at, request.handled_by = "invited", current, admin_id
    db.commit()
    link = f"{base_url.rstrip('/')}/invitation/{token}"
    sent, error = _send_invitation_email(db, address, first, link, admin_id=admin_id)
    return CreatedInvitation(invitation, link, sent, error)


def _send_invitation_email(
    db: Session, email: str, first_name: str, link: str, *, admin_id: UUID | None = None
) -> tuple[bool, str | None]:
    from opencoach.email_service import send_email
    from opencoach.services.mail_settings import MailNotConfiguredError, load_smtp_config

    try:
        config = load_smtp_config(db)
    except MailNotConfiguredError:
        return False, "Pas de serveur d'e-mails réglé : copie le lien et envoie-le toi-même."
    greeting = f"Bonjour {first_name}," if first_name else "Bonjour,"
    body = (
        f"{greeting}\n\n"
        "Tu es invité(e) à rejoindre OpenCoach, le coach d'entraînement course et trail.\n\n"
        f"Crée ton compte avec ce lien (valable {INVITATION_DAYS} jours, une seule fois) :\n{link}\n\n"
        "Ensuite, compte dix minutes :\n"
        "1. Sur l'écran Aujourd'hui, « Fais ton premier réglage » : quatre étapes, et ce que tu ne\n"
        "   connais pas (FC max, VMA) est estimé.\n"
        "2. Relie ta montre : COROS, ou une autre montre par Intervals.icu.\n"
        "3. Ajoute ta prochaine course, puis crée ton programme dans le Plan.\n\n"
        "Installe OpenCoach sur ton téléphone comme une application : l'écran d'accueil te montre comment.\n"
        "Tout est expliqué dans Documentation → Bien démarrer.\n\n"
        "Tes données restent sur ce serveur ; la page Confidentialité dit tout, et tu peux les télécharger\n"
        "ou les effacer à tout moment depuis ton profil.\n\n"
        "À bientôt sur les sentiers !"
    )
    from opencoach.services import background

    factory = background.session_factory(db)

    def deliver() -> None:
        # Hors de la requête : le serveur d'e-mails peut mettre 20 s à répondre.
        try:
            send_email(config, recipient_email=email, subject="Ton invitation à OpenCoach", body=body)
        except Exception:  # noqa: BLE001 - l'invitation reste valable, l'admin est prévenu
            logger.warning("E-mail d'invitation non parti.", exc_info=True)
            if admin_id is None:
                return
            from opencoach.services.push_notification import PushNotificationService

            with factory() as session:
                PushNotificationService(session).send_training_reminder(
                    user_id=admin_id,
                    title="Invitation non envoyée",
                    body=f"L'e-mail pour {email} n'est pas parti : renvoie un nouveau lien depuis Administration → Invitations.",
                    url=ADMIN_URL,
                    category="system",
                )
                session.commit()

    background.run_later(deliver)
    return True, None


def valid_invitation(db: Session, token: str, *, now: datetime | None = None) -> Invitation | None:
    if not token or len(token) > 200:
        return None
    invitation = db.scalar(select(Invitation).where(Invitation.token_hash == token_hash(token)))
    current = now or _now()
    if (
        invitation is None
        or invitation.used_at is not None
        or invitation.revoked_at is not None
        or invitation.expires_at <= current
    ):
        return None
    return invitation


def decline_request(db: Session, request_id: UUID, admin_id: UUID) -> None:
    request = db.get(InvitationRequest, request_id)
    if request is None:
        raise InvitationError("Demande introuvable.")
    request.status, request.handled_at, request.handled_by = "declined", _now(), admin_id
    db.commit()


def revoke_invitation(db: Session, invitation_id: UUID) -> None:
    invitation = db.get(Invitation, invitation_id)
    if invitation is None:
        raise InvitationError("Invitation introuvable.")
    if invitation.used_at is None:
        invitation.revoked_at = _now()
        db.commit()


def invitation_state(invitation: Invitation, now: datetime | None = None) -> str:
    current = now or _now()
    if invitation.used_at is not None:
        return "used"
    if invitation.revoked_at is not None:
        return "revoked"
    if invitation.expires_at <= current:
        return "expired"
    return "pending"
