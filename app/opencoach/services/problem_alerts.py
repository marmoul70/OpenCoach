"""Prévient les administrateurs des nouvelles erreurs du journal.

Appelé à la fin de chaque tâche planifiée (``run_logged_task``), donc au
moins toutes les 15 minutes. Un seul message groupé ; une erreur déjà
signalée ne l'est de nouveau que si elle revient après avoir été marquée
comme traitée. Rien la nuit : les erreurs attendent 8 h.

Les échecs de synchronisation automatique et de sauvegarde ont déjà leur
propre notification : ils restent dans le journal, sans doublon.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

PROBLEM_KIND = "journal_errors"
PROBLEM_URL = "/admin?section=journal"
PARIS = ZoneInfo("Europe/Paris")
DAY_START = time(8, 0)
DAY_END = time(21, 0)
MIN_INTERVAL = timedelta(hours=1)

# Libellés de ``run_logged_task`` dont l'échec est déjà notifié.
ALREADY_NOTIFIED_TASKS = (
    "Synchronisation COROS",
    "Synchronisation Intervals.icu",
    "Sauvegarde",
)


def alert_message(titles: list[str]) -> tuple[str, str]:
    first = titles[0] if len(titles[0]) <= 140 else f"{titles[0][:139]}…"
    if len(titles) == 1:
        return "Nouvelle erreur OpenCoach", first
    others = len(titles) - 1
    return (
        f"{len(titles)} nouvelles erreurs OpenCoach",
        f"{first} Et {others} autre{'s' if others > 1 else ''} dans le journal.",
    )


def notify_new_problems(session: Session, *, now: datetime | None = None) -> int:
    """Renvoie le nombre d'erreurs signalées."""

    from opencoach.database.models import ProblemReport
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    if not DAY_START <= current.astimezone(PARIS).time() < DAY_END:
        return 0
    utc_now = current.astimezone(timezone.utc).replace(tzinfo=None)
    last = session.scalar(
        select(ProblemReport.notified_at)
        .where(ProblemReport.notified_at.is_not(None))
        .order_by(ProblemReport.notified_at.desc())
        .limit(1)
    )
    if last is not None and utc_now - last < MIN_INTERVAL:
        return 0
    rows = list(
        session.scalars(
            select(ProblemReport)
            .where(
                ProblemReport.level == "error",
                ProblemReport.resolved_at.is_(None),
                ProblemReport.notified_at.is_(None),
                or_(
                    ProblemReport.source != "task",
                    ProblemReport.location.is_(None),
                    ProblemReport.location.not_in(ALREADY_NOTIFIED_TASKS),
                ),
            )
            .order_by(ProblemReport.last_seen_at.desc())
        )
    )
    if not rows:
        return 0
    title, body = alert_message([row.title for row in rows])
    # Marquées avant l'envoi : un envoi en échec ne recommence pas en boucle.
    for row in rows:
        row.notified_at = utc_now
    session.commit()
    PushNotificationService(session).send_admin_alert(
        kind=PROBLEM_KIND, title=title, body=body, url=PROBLEM_URL
    )
    session.commit()
    return len(rows)
