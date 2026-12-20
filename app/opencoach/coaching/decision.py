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
            reason=_caution_reason(readiness),
        )

    return CoachDecision(
        action="keep",
        reason="Ta forme du jour permet de garder la séance prévue.",
    )


# Ce qui fait baisser la forme du jour, dit simplement.
_CAUSES = {
    "illness": "tu as signalé être malade",
    "pain": "tu as signalé une gêne",
    "subjective_fatigue": "tu as signalé de la fatigue",
    "treatment_impact": "un traitement peut peser sur ta forme",
    "coros_recovery": "ta récupération COROS est basse",
    "hrv": "ta VFC est sous ta norme",
    "resting_hr": "ta FC de repos est au-dessus de ta norme",
    "sleep_duration": "ta nuit a été courte",
    "sleep_score": "ton sommeil a été moins bon",
    "training_load": "ta fatigue récente dépasse ta forme de fond",
}


def _caution_reason(readiness: DailyReadiness) -> str:
    """Nomme la ou les mesures en cause, les plus graves d'abord.

    « Récupération basse » n'est écrit que si c'est vraiment le cas :
    une seule mesure hors norme ne doit pas faire croire à l'athlète
    qu'il est épuisé.
    """

    flagged = sorted(
        (
            signal
            for signal in readiness.signals
            if signal.level in {"warning", "critical"} and signal.metric in _CAUSES
        ),
        key=lambda signal: signal.level != "critical",
    )
    causes = list(dict.fromkeys(_CAUSES[signal.metric] for signal in flagged))[:2]
    if not causes:
        return "Ta forme du jour est en retrait."
    text = " et ".join(causes)
    return f"À surveiller : {text}."


def _brought_forward(session: TrainingSession) -> bool:
    """Vrai si l'athlète a avancé cette séance pour en remplacer une autre."""

    if not is_athlete_move(session):
        return False
    return str(session.prescription[MOVE_MARKER]) > session.date.isoformat()
