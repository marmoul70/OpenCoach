"""Vue d'ensemble de l'administration : comptes et choses à traiter.

Rien de personnel ni de matériel : pour chaque compte, son nom, s'il est actif,
le jour de sa dernière visite et si une montre est reliée (oui, non, ou reliée
mais sans synchro depuis 48 h). Jamais la marque, le modèle, ni une donnée
d'entraînement.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    AthleteProfile,
    FeedbackMessage,
    IntegrationConnection,
    InvitationRequest,
    ProblemReport,
    User,
)
from opencoach.services.coros_activities_sync import last_activities_sync_at

PARIS = ZoneInfo("Europe/Paris")
WATCH_PROVIDERS = ("coros", "intervals")
STALLED_AFTER = timedelta(hours=48)


@dataclass(frozen=True)
class AccountLine:
    id: UUID
    name: str
    active: bool
    is_admin: bool
    is_self: bool
    created_on: date
    last_seen_on: date | None
    # « linked », « stalled » (reliée, plus de synchro depuis 48 h) ou « none ».
    watch: str


@dataclass(frozen=True)
class Overview:
    accounts: list[AccountLine]
    messages_unread: int
    invitation_requests: int
    journal_open: int


def watch_state(connections: list[tuple[bool, bool, datetime | None, dict | None]], now: datetime) -> str:
    """(activée, secret enregistré, dernière synchro, config) de chaque connexion d'un athlète."""

    linked = [(synced, config) for enabled, has_secret, synced, config in connections if enabled and has_secret]
    if not linked:
        return "none"
    moments = [moment for synced, config in linked for moment in (synced, last_activities_sync_at(config)) if moment]
    if moments and now - max(moments) <= STALLED_AFTER:
        return "linked"
    return "stalled"


def _name(profile: AthleteProfile | None, user: User) -> str:
    parts = [part for part in (getattr(profile, "first_name", None), getattr(profile, "last_name", None)) if part]
    return " ".join(parts) or user.username or "Compte sans nom"


def build_overview(db: Session, admin_id: UUID, *, now: datetime | None = None) -> Overview:
    moment = now or datetime.now(timezone.utc).replace(tzinfo=None)
    users = db.scalars(select(User).order_by(User.created_at.asc())).all()
    profiles = {profile.user_id: profile for profile in db.scalars(select(AthleteProfile)).all()}
    connections: dict[UUID, list] = {}
    for profile_id, enabled, secret, synced, config in db.execute(
        select(
            IntegrationConnection.athlete_profile_id,
            IntegrationConnection.enabled,
            IntegrationConnection.encrypted_secret.is_not(None),
            IntegrationConnection.last_synced_at,
            IntegrationConnection.config,
        ).where(IntegrationConnection.provider.in_(WATCH_PROVIDERS))
    ).all():
        connections.setdefault(profile_id, []).append((bool(enabled), bool(secret), synced, config))

    accounts = []
    for user in users:
        profile = profiles.get(user.id)
        accounts.append(
            AccountLine(
                id=user.id,
                name=_name(profile, user),
                active=user.active,
                is_admin=user.is_admin,
                is_self=user.id == admin_id,
                created_on=user.created_at.replace(tzinfo=timezone.utc).astimezone(PARIS).date(),
                last_seen_on=user.last_seen_on,
                watch=watch_state(connections.get(profile.id, []) if profile else [], moment),
            )
        )
    return Overview(
        accounts=accounts,
        messages_unread=db.scalar(select(func.count()).select_from(FeedbackMessage).where(FeedbackMessage.read_at.is_(None))) or 0,
        invitation_requests=db.scalar(
            select(func.count()).select_from(InvitationRequest).where(InvitationRequest.status == "pending")
        ) or 0,
        journal_open=db.scalar(select(func.count()).select_from(ProblemReport).where(ProblemReport.resolved_at.is_(None))) or 0,
    )
