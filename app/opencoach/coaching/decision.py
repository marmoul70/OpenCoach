"""Conseil du jour pour une séance prévue.

Le coach ne réécrit jamais la séance : il dit qu'elle tient, ou il
alerte. Si l'athlète n'est pas en forme, c'est à lui de l'inverser avec
une plus facile ou de l'annuler.
"""

from opencoach.coaching.daily_checkin import AthleteDailyCheckIn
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
    checkin: AthleteDailyCheckIn | None = None,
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
        lone = _lone_measure(readiness)
        if lone is not None and _feels_good(checkin):
            # Une seule mesure de la nuit hors norme, tout le reste bon et
            # l'athlète qui se sent bien : son ressenti compte, on garde.
            return CoachDecision(
                action="keep",
                reason=(
                    f"{_CAUSES[lone][0].upper()}{_CAUSES[lone][1:]}, {FEELING_KEPT_MARK} "
                    "et le reste est dans ta norme : garde la séance, en restant "
                    "attentif à tes sensations."
                ),
            )
        if _gentle_still_fine(session, readiness):
            # Séance facile : il n'y a pas plus facile, et elle aide à
            # récupérer. On la garde, en le disant.
            return CoachDecision(
                action="keep",
                reason=(
                    f"{_caution_cause(readiness)}, mais c'est une séance facile : "
                    "elle aide à récupérer. Garde-la très à l'aise, sans regarder "
                    "l'allure."
                ),
            )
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


# Séances faciles : une forme moyenne ne les remet pas en cause.
GENTLE_SESSION_TYPES = frozenset({"aerobic_easy", "recovery", "return_to_running"})
# Signalements de l'athlète qui pèsent même sur une séance facile.
_REPORTED = {"illness", "pain", "subjective_fatigue"}


def _gentle_still_fine(session: TrainingSession, readiness: DailyReadiness) -> bool:
    if session.type not in GENTLE_SESSION_TYPES:
        return False
    if readiness.score < _LONE_MEASURE_MIN_SCORE:
        return False
    return not any(
        signal.metric in _REPORTED and signal.level in {"warning", "critical"}
        for signal in readiness.signals
    )


def _caution_cause(readiness: DailyReadiness) -> str:
    causes = _flagged_causes(readiness)
    text = " et ".join(causes) if causes else "ta forme du jour est un peu en dessous"
    return text[0].upper() + text[1:]


# Repère des séances gardées grâce au ressenti (repris par le briefing).
FEELING_KEPT_MARK = "mais tu te sens bien"

# Mesures de la nuit qu'un bon ressenti peut contrebalancer seules.
_NIGHT_MEASURES = {"hrv", "resting_hr", "sleep_duration", "sleep_score"}
# Récupération COROS minimale pour faire confiance au ressenti.
_RECOVERED_PERCENT = 80.0
# En dessous, la forme est trop basse pour passer outre, même en forme.
_LONE_MEASURE_MIN_SCORE = 50.0


def _feels_good(checkin: AthleteDailyCheckIn | None) -> bool:
    return (
        checkin is not None
        and not checkin.illness
        and checkin.energy_rating >= 4
        and checkin.pain_wellness_rating >= 4
    )


def _lone_measure(readiness: DailyReadiness) -> str | None:
    """La seule mesure de la nuit en alerte, si tout le reste va bien."""

    if readiness.score < _LONE_MEASURE_MIN_SCORE:
        return None
    flagged = [signal for signal in readiness.signals if signal.level in {"warning", "critical"}]
    if len(flagged) != 1 or flagged[0].metric not in _NIGHT_MEASURES:
        return None
    recovery = next((signal for signal in readiness.signals if signal.metric == "coros_recovery"), None)
    if recovery is not None and (recovery.current_value or 0) < _RECOVERED_PERCENT:
        return None
    return flagged[0].metric


def _caution_reason(readiness: DailyReadiness) -> str:
    """Nomme la ou les mesures en cause, les plus graves d'abord.

    « Récupération basse » n'est écrit que si c'est vraiment le cas :
    une seule mesure hors norme ne doit pas faire croire à l'athlète
    qu'il est épuisé.
    """

    causes = _flagged_causes(readiness)
    if not causes:
        return "Ta forme du jour est en retrait."
    text = " et ".join(causes)
    return f"À surveiller : {text}."


def _flagged_causes(readiness: DailyReadiness) -> list[str]:
    """Deux mesures en cause au plus, les plus graves d'abord."""

    flagged = sorted(
        (
            signal
            for signal in readiness.signals
            if signal.level in {"warning", "critical"} and signal.metric in _CAUSES
        ),
        key=lambda signal: signal.level != "critical",
    )
    return list(dict.fromkeys(_CAUSES[signal.metric] for signal in flagged))[:2]


def _brought_forward(session: TrainingSession) -> bool:
    """Vrai si l'athlète a avancé cette séance pour en remplacer une autre."""

    if not is_athlete_move(session):
        return False
    return str(session.prescription[MOVE_MARKER]) > session.date.isoformat()
