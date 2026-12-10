"""Types de notifications que l'athlète peut couper.

Un type coupé n'est ni envoyé sur les appareils ni enregistré dans le
centre de notifications. Absent des préférences = activé.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class NotificationKind:
    key: str
    label: str
    description: str


NOTIFICATION_KINDS: tuple[NotificationKind, ...] = (
    NotificationKind("morning_briefing", "Briefing du matin", "Forme du jour, séance et météo, entre 8 h et 10 h."),
    NotificationKind("tomorrow_session", "Séance de demain", "Rappel de la séance du lendemain, le soir à 20 h."),
    NotificationKind("activity_link", "Sortie à associer", "Nouvelle sortie synchronisée à rattacher à une séance."),
    NotificationKind("checkin", "Rappel du ressenti", "Le matin, si la nuit et la séance du jour le justifient."),
    NotificationKind("checkin_noon", "Ressenti oublié à midi", "À midi, si le ressenti du jour n'est pas encore renseigné."),
    NotificationKind("weekly_program", "Programme de la semaine", "Débrief et nouveau programme, le dimanche soir."),
    NotificationKind("monthly_summary", "Bilan du mois", "Kilomètres, D+ et courses du mois écoulé, le 1er."),
    NotificationKind("sync_errors", "Problèmes de synchronisation", "COROS, Intervals.icu ou données santé indisponibles."),
    NotificationKind("backup_errors", "Échec de sauvegarde", "La sauvegarde automatique de la nuit a échoué."),
    NotificationKind("weather_alerts", "Alertes météo", "Vigilances du jour (neige, orage, vent…) dans l'application."),
)
_KEYS = {kind.key for kind in NOTIFICATION_KINDS}


def _user(session: object, user_id: UUID):
    from opencoach.database.models import User

    getter = getattr(session, "get", None)
    if getter is None:
        return None
    try:
        return getter(User, user_id)
    except Exception:  # noqa: BLE001  (session factice des tests)
        return None


def preferences_for(session: object, user_id: UUID) -> dict[str, bool]:
    user = _user(session, user_id)
    stored = (getattr(user, "notification_preferences", None) or {}) if user else {}
    return {kind.key: stored.get(kind.key, True) is not False for kind in NOTIFICATION_KINDS}


def notification_enabled(session: object, user_id: UUID, kind: str | None) -> bool:
    """Vrai si l'athlète reçoit ce type de notification (ou sans type)."""

    if kind is None:
        return True
    return preferences_for(session, user_id).get(kind, True)


def update_preferences(session, user_id: UUID, changes: dict[str, bool]) -> dict[str, bool]:
    user = _user(session, user_id)
    if user is None:
        raise LookupError("Compte introuvable.")
    current = dict(user.notification_preferences or {})
    for key, enabled in changes.items():
        if key in _KEYS:
            current[key] = bool(enabled)
    user.notification_preferences = current
    session.commit()
    return preferences_for(session, user_id)
