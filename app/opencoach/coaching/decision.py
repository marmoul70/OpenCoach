"""Conseil du jour pour une séance prévue.

Le coach ne réécrit jamais la séance : il dit qu'elle tient, ou il
alerte. Si l'athlète n'est pas en forme, c'est à lui de l'inverser avec
une plus facile ou de l'annuler.
"""

from opencoach.config import CoachDecisionThresholds
from opencoach.models import TrainingSession
from opencoach.planning.sessions.athlete_swap import MOVE_MARKER, is_athlete_move
from opencoach.readiness import DailyReadiness
from opencoach.training import RecentLoadAssessment

from .models import CoachDecision


def decide_training_session(
    *,
    session: TrainingSession,
    readiness: DailyReadiness,
    thresholds: CoachDecisionThresholds,
    recent_load: RecentLoadAssessment | None = None,
) -> CoachDecision:
    """Garde la séance, ou alerte sur la charge récente ou la récupération."""

    if session.type == "rest":
        return CoachDecision(action="keep", reason="Journée de repos prévue.")

    if _brought_forward(session):
        # Séance plus facile déjà prise à la place d'une autre : pas de seconde alerte.
        return CoachDecision(
            action="keep",
            reason="Séance que tu as choisi de faire ce jour-là.",
        )

    if recent_load is not None and recent_load.has_critical:
        return CoachDecision(
            action="caution",
            reason=next(
                signal.reason
                for signal in recent_load.signals
                if signal.level == "critical"
            ),
        )

    if readiness.score < thresholds.keep_min:
        return CoachDecision(
            action="caution",
            reason="Ta récupération est basse aujourd'hui.",
        )

    return CoachDecision(
        action="keep",
        reason="Ta forme du jour permet de garder la séance prévue.",
    )


def _brought_forward(session: TrainingSession) -> bool:
    """Vrai si l'athlète a avancé cette séance pour en remplacer une autre."""

    if not is_athlete_move(session):
        return False
    return str(session.prescription[MOVE_MARKER]) > session.date.isoformat()
