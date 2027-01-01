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
    # Concerne l'instance, pas l'athlète : proposé et envoyé aux seuls admins.
    admin_only: bool = False


NOTIFICATION_KINDS: tuple[NotificationKind, ...] = (
    NotificationKind("morning_briefing", "Briefing du matin", "Forme du jour, séance et météo, entre 8 h et 10 h."),
    NotificationKind("tomorrow_session", "Séance de demain", "Rappel de la séance du lendemain, le soir à 20 h."),
    NotificationKind("activity_link", "Sortie à associer", "Nouvelle sortie synchronisée à rattacher à une séance."),
    NotificationKind("checkin", "Rappel du ressenti", "Le matin, si la nuit et la séance du jour le justifient."),
    NotificationKind("checkin_noon", "Ressenti oublié à midi", "À midi, si le ressenti du jour n'est pas encore renseigné."),
    NotificationKind("weekly_program", "Programme de la semaine", "Débrief et nouveau programme, le dimanche soir."),
    NotificationKind("monthly_summary", "Bilan du mois", "Kilomètres, D+ et courses du mois écoulé, le 1er."),
    NotificationKind("getting_started", "Bien démarrer", "Un seul message, si une étape manque encore deux jours après ton inscription."),
    NotificationKind("feedback_replies", "Réponses à tes messages", "Quand l'administrateur répond à un problème ou une idée que tu as envoyé."),
    NotificationKind("reminders", "Mes rappels", "Les rappels que tu as programmés, au jour et à l'heure choisis."),
    NotificationKind("pps", "PPS", "Un mois et une semaine avant la fin de ton Pass Prévention Santé, et si une course tombe après."),
    NotificationKind("documents", "Mes documents", "Un mois et une semaine avant la fin de ta pièce d’identité ou de ta licence."),
    NotificationKind("race_eve", "Veille de course", "La veille au soir : heure de départ, dîner et ta check-list (dossard, matériel, ravitos)."),
    NotificationKind("records", "Records", "Un nouveau record (1 km, 5 km, 10 km, semi, marathon) ou ta plus longue sortie de l'année."),
    NotificationKind("birthday", "Anniversaire et fêtes", "Un petit mot le jour de ton anniversaire (si ta date de naissance est renseignée), à Noël et au Nouvel An."),
    NotificationKind("year_souvenir", "Souvenir de l'année", "Ton année en e-mail, le 31 décembre au soir."),
    NotificationKind("nutrition_expiry", "Produits bientôt périmés", "Gels, barres, poudres : 30 jours avant la date, puis une fois périmés."),
    NotificationKind("sync_errors", "Problèmes de synchronisation", "COROS, Intervals.icu ou données santé indisponibles."),
    NotificationKind("backup_errors", "Échec de sauvegarde", "La sauvegarde automatique de la nuit a échoué.", admin_only=True),
    NotificationKind("server_health", "Santé du serveur", "Disque presque plein, mémoire ou processeur saturés, accès internet coupé.", admin_only=True),
    NotificationKind("feedback", "Messages des athlètes", "Un athlète signale un problème ou propose une idée.", admin_only=True),
    NotificationKind("invitation_requests", "Demandes d'invitation", "Quelqu'un demande à rejoindre OpenCoach depuis la page de connexion.", admin_only=True),
    NotificationKind("journal_errors", "Erreurs d'OpenCoach", "Nouvelle erreur notée dans Administration → Journal, entre 8 h et 21 h.", admin_only=True),
    NotificationKind("weather_alerts", "Alertes météo", "Vigilances du jour (neige, orage, vent…) dans l'application."),
)
_KEYS = {kind.key for kind in NOTIFICATION_KINDS}

# E-mail en secours : seulement si aucun appareil ne reçoit les notifications,
# et pour les messages importants (pas le briefing quotidien ni les alertes).
EMAIL_FALLBACK_KEY = "email_fallback"
EMAIL_KINDS = frozenset({
    "tomorrow_session", "weekly_program", "feedback_replies", "reminders", "pps", "documents", "race_eve",
    "getting_started",
})
_ADMIN_KEYS = {kind.key for kind in NOTIFICATION_KINDS if kind.admin_only}


def _user(session: object, user_id: UUID):
    from opencoach.database.models import User

    getter = getattr(session, "get", None)
    if getter is None:
        return None
    try:
        return getter(User, user_id)
    except Exception:  # noqa: BLE001  (session factice des tests)
        return None


def visible_kinds(session: object, user_id: UUID) -> tuple[NotificationKind, ...]:
    """Types proposés à ce compte : ceux de l'instance aux seuls admins."""

    user = _user(session, user_id)
    is_admin = bool(user is not None and user.is_admin)
    return tuple(kind for kind in NOTIFICATION_KINDS if is_admin or not kind.admin_only)


def preferences_for(session: object, user_id: UUID) -> dict[str, bool]:
    user = _user(session, user_id)
    stored = (getattr(user, "notification_preferences", None) or {}) if user else {}
    return {kind.key: stored.get(kind.key, True) is not False for kind in NOTIFICATION_KINDS}


def notification_enabled(session: object, user_id: UUID, kind: str | None) -> bool:
    """Vrai si l'athlète reçoit ce type de notification (ou sans type)."""

    if kind is None:
        return True
    if kind in _ADMIN_KEYS:
        user = _user(session, user_id)
        if user is not None and not user.is_admin:
            return False
    return preferences_for(session, user_id).get(kind, True)


def email_fallback_enabled(session: object, user_id: UUID) -> bool:
    """Activé par défaut ; l'athlète peut le couper dans Réglages → Notifications."""

    user = _user(session, user_id)
    stored = (getattr(user, "notification_preferences", None) or {}) if user else {}
    return stored.get(EMAIL_FALLBACK_KEY, True) is not False


def update_preferences(session, user_id: UUID, changes: dict[str, bool]) -> dict[str, bool]:
    user = _user(session, user_id)
    if user is None:
        raise LookupError("Compte introuvable.")
    current = dict(user.notification_preferences or {})
    for key, enabled in changes.items():
        if key in _KEYS or key == EMAIL_FALLBACK_KEY:
            current[key] = bool(enabled)
    user.notification_preferences = current
    session.commit()
    return preferences_for(session, user_id)
