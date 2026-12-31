"""Débrief d'une séance : verdict, contexte, comparaison et suite.

Complète l'analyse « prévu / réalisé » (``training/session_execution``)
avec ce que le coach sait par ailleurs : relief, météo, dérive cardiaque,
ressenti, état du jour, sorties comparables et prochaine séance. Règles
Python déterministes ; chaque information n'est dite qu'une fois.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, replace
from datetime import date, timedelta
from statistics import median

from opencoach.coaching.training_effect import EffectReview
from opencoach.coaching.coach_reading import FormFacts, PlannedPeak, RaceDemand, form_reading, race_reading
from opencoach.coaching.endurance import EnduranceOuting, compare_outing, usual_drift
from opencoach.coaching.repetition_paces import RepetitionReview
from opencoach.coaching.session_coach_note import NoteFacts, build_coach_note, longest_recent_run_minutes
from opencoach.models import Activity, TrainingSession
from opencoach.training.session_execution.goal_analysis.models import (
    GoalComplianceStatus,
    GoalMetricAssessment,
    GoalType,
    SessionDebriefInsights,
    SessionGoalAnalysis,
)
from opencoach.training.session_execution.intensity import (
    CEILING_SESSION_TYPES,
    heart_rate_target,
)
from opencoach.training.session_execution.models import (
    SessionExecutionAssessment,
)
from opencoach.training.session_execution.status import AssessmentStatus

HILLY_METERS_PER_KM = 15
HOT_CELSIUS = 24
COLD_CELSIUS = 0
WINDY_KMH = 30
LONG_MINUTES = 90

MARKED_DRIFT_PERCENT = 10
LOW_DRIFT_PERCENT = 5

# Sorties comparables : même sport, durée, relief et FC proches.
COMPARISON_DAYS = 90
COMPARISON_MINIMUM = 3
COMPARISON_DURATION = (0.7, 1.4)
COMPARISON_HEART_RATE = 10
COMPARISON_CLIMB = 6
PROGRESS_PERCENT = 3

_STRENGTH_TYPES = frozenset({"strength_lower_body", "strength_core"})
_DEMANDING_TYPES = frozenset({
    "threshold",
    "speed_development",
    "vo2max",
    "uphill_strength",
    "uphill_strength_endurance",
    "uphill_threshold",
    "downhill_specificity",
    "race_specific",
})
_HILL_TYPES = frozenset({
    "uphill_strength",
    "uphill_strength_endurance",
    "uphill_threshold",
    "downhill_specificity",
})
_SPORT_FAMILIES = {
    "Trail": "trail",
    "TrailRun": "trail",
    "Course extérieure": "route",
    "Run": "route",
    "Course sur tapis": "tapis",
    "VirtualRun": "tapis",
    "Piste": "piste",
}

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)


@dataclass(frozen=True, slots=True)
class RepetitionSummary:
    """Répétitions d'une séance fractionnée déjà débriefée."""

    date: date
    target_duration: float | None
    target_distance: float | None
    duration: float | None
    distance: float | None


@dataclass(frozen=True, slots=True)
class DebriefContext:
    """Faits extérieurs à la séance ; tout est facultatif."""

    drift_percent: float | None = None
    split_percent: float | None = None
    feel_level: int | None = None
    feel_label: str | None = None
    weather: dict | None = None
    energy_rating: int | None = None
    pain_rating: int | None = None
    illness: bool = False
    recent_activities: tuple[Activity, ...] = ()
    previous_repetitions: tuple[RepetitionSummary, ...] = ()
    next_session: TrainingSession | None = None
    # Sorties longues d'avant, pour juger la tenue sur la durée.
    earlier_outings: tuple[EnduranceOuting, ...] = ()
    repetitions: RepetitionReview | None = None
    # Effet mesuré par la montre, comparé au travail prévu.
    effect_review: EffectReview | None = None
    aerobic_effect: float | None = None
    # Semaine du programme : « loading », « recovery »… (None si inconnue).
    week_type: str | None = None
    # Prochaine course prévue : nom et date.
    race_name: str | None = None
    race_day: date | None = None
    race_distance_km: float | None = None
    race_elevation_gain_m: float | None = None
    # Temps visé par l'athlète.
    race_minutes: float | None = None
    # Durée estimée d'après l'historique, et objectif principal ou non.
    race_expected_minutes: float | None = None
    race_primary: bool = True
    # Sortie longue la plus longue prévue par le programme avant la course.
    race_planned_peak: PlannedPeak | None = None
    # Prochaine sortie longue prévue.
    next_long_day: date | None = None
    next_long_minutes: int | None = None
    # FC écartée parce que peu fiable (pourquoi), ``None`` sinon.
    heart_rate_issue: str | None = None


def build_session_debrief(
    *,
    session: TrainingSession,
    activity: Activity,
    assessment: SessionExecutionAssessment,
    context: DebriefContext,
) -> SessionExecutionAssessment:
    """Réécrit le débrief à partir du verdict et du contexte."""

    goal = assessment.goal_analysis
    if goal is None or goal.goal_type is GoalType.REST:
        return assessment

    overall = assessment.overall_status
    climb = _climb_per_km(activity)
    metrics = {metric.key: metric for metric in goal.metrics}

    if goal.goal_type is GoalType.ENDURANCE:
        softened = False
        excuse = _excuse(climb, context.weather)
        under = metrics.get("time_under_heart_rate_ceiling")
        if (
            excuse is not None
            and _judged(under)
            and under.status is GoalComplianceStatus.NON_COMPLIANT
        ):
            # Relief ou chaleur : la FC monte sans que l'allure soit en cause.
            goal = replace(goal, overall_status=GoalComplianceStatus.ATTENTION)
            overall = AssessmentStatus.PARTIAL
            softened = True
        if excuse is not None and softened:
            excuse += " J'en tiens compte dans le verdict."
        goal = _endurance_goal(session, activity, goal, context, excuse)
    elif goal.goal_type is GoalType.INTERVALS:
        review = context.repetitions
        if (
            review is not None
            and review.missed
            and goal.overall_status is GoalComplianceStatus.OK
        ):
            # Durées respectées, mais ni l'allure ni la FC du travail prévu.
            goal = replace(goal, overall_status=GoalComplianceStatus.ATTENTION)
            overall = AssessmentStatus.PARTIAL
        goal = _intervals_goal(goal, context)

    goal = replace(
        goal,
        insights=SessionDebriefInsights(
            context=tuple(_context_lines(context, climb)),
            comparison=(
                _compare_repetitions(session, metrics, context.previous_repetitions)
                if goal.goal_type is GoalType.INTERVALS
                else _join(
                    _compare_outings(session, activity, context.recent_activities),
                    compare_outing(
                        drift_percent=context.drift_percent,
                        moving_seconds=activity.moving_time_seconds,
                        temperature_c=(context.weather or {}).get("temperature_c"),
                        earlier=context.earlier_outings,
                    ),
                )
                if goal.goal_type is GoalType.ENDURANCE
                else None
            ),
            next_step=_next_step(session, activity, goal, context),
            repetitions=(
                context.repetitions.to_dict() if context.repetitions else None
            ),
            coach=build_coach_note(
                session=session,
                activity=activity,
                goal=goal,
                facts=NoteFacts(
                    climb_per_km=climb,
                    temperature_c=(context.weather or {}).get("temperature_c"),
                    drift_percent=context.drift_percent,
                    split_percent=context.split_percent,
                    feel_level=context.feel_level,
                    energy_rating=context.energy_rating,
                    pain_rating=context.pain_rating,
                    illness=context.illness,
                    efficiency_change=(
                        efficiency_change(session, activity, context.recent_activities)
                        if goal.goal_type is GoalType.ENDURANCE
                        else None
                    ),
                    repetition_change=(
                        repetition_change(session, metrics, context.previous_repetitions)
                        if goal.goal_type is GoalType.INTERVALS
                        else None
                    ),
                    repetitions=context.repetitions,
                    effect=context.effect_review,
                    aerobic_effect=context.aerobic_effect,
                    next_session=context.next_session,
                    week_type=context.week_type,
                    race_name=context.race_name,
                    race_day=context.race_day,
                    longest_recent_minutes=longest_recent_run_minutes(
                        activity, context.recent_activities, before=session.date
                    ),
                    form=_form(session, activity, goal, metrics, context, climb),
                    race=_race(session, activity, context, climb),
                    heart_rate_issue=context.heart_rate_issue,
                ),
            ),
        ),
    )
    return replace(assessment, overall_status=overall, goal_analysis=goal)


# ----------------------------------------------------------------------
# Ta forme, face à ta course
# ----------------------------------------------------------------------

# Sortie à pied d'au moins 1 h 50 : compte comme entraînement de l'estomac.
FUELED_RUN_MINUTES = 110
FUELED_RUN_DAYS = 70


def _form(session, activity, goal, metrics, context: DebriefContext, climb: float | None):
    minutes = (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60
    usual = usual_drift(context.earlier_outings)
    pace = (
        pace_change_at_same_heart_rate(session, activity, context.recent_activities)
        if goal.goal_type is GoalType.ENDURANCE
        else None
    )
    temperature = (context.weather or {}).get("temperature_c")
    return form_reading(FormFacts(
        session_type=session.type,
        minutes=minutes,
        average_heart_rate=activity.average_heart_rate,
        drift_percent=context.drift_percent if minutes >= 75 else None,
        usual_drift_percent=usual[0] if usual else None,
        usual_drift_count=usual[1] if usual else 0,
        pace_change_seconds=pace[0] if pace else None,
        efficiency_change=pace[1] if pace else None,
        comparable_count=pace[2] if pace else 0,
        repetition_change=(
            repetition_change(session, metrics, context.previous_repetitions)
            if goal.goal_type is GoalType.INTERVALS
            else None
        ),
        hot=temperature is not None and temperature >= 24,
        hilly=climb is not None and climb >= 15,
        felt_hard=context.feel_level is not None and context.feel_level >= 4,
    ))


def _race(session, activity, context: DebriefContext, climb: float | None):
    if not context.race_name or context.race_day is None:
        return None
    minutes = (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60
    return race_reading(
        RaceDemand(
            name=context.race_name,
            day=context.race_day,
            distance_km=context.race_distance_km,
            elevation_gain_m=context.race_elevation_gain_m,
            minutes=context.race_minutes,
            expected_minutes=context.race_expected_minutes,
            primary=context.race_primary,
            planned_peak=context.race_planned_peak,
        ),
        today=session.date,
        minutes=minutes,
        longest_minutes=longest_recent_run_minutes(activity, context.recent_activities, before=session.date),
        climb_per_km=climb,
        next_long_day=context.next_long_day,
        next_long_minutes=context.next_long_minutes,
        fueled_long_runs=fueled_long_runs(activity, context.recent_activities, before=session.date),
        long_session=session.type == "long_endurance" or minutes >= 90,
    )


def fueled_long_runs(activity: Activity, recent: tuple[Activity, ...], *, before: date) -> int:
    """Sorties à pied d'au moins 1 h 50 des dix semaines d'avant (hors celle-ci)."""

    from opencoach.training.activity_segments import is_running_sport

    start = before - timedelta(days=FUELED_RUN_DAYS)
    return sum(
        1
        for item in recent
        if item.id != activity.id
        and is_running_sport(item.sport_type)
        and start <= (item.start_at_local or item.start_at).date() < before
        and (item.moving_time_seconds or item.elapsed_time_seconds or 0) >= FUELED_RUN_MINUTES * 60
    )


def pace_change_at_same_heart_rate(
    session: TrainingSession,
    activity: Activity,
    recent: tuple[Activity, ...],
) -> tuple[float, float, int] | None:
    """(écart d'allure en s/km à FC égale, négatif = plus vite ; écart d'efficacité en % ; nombre de sorties)."""

    change = efficiency_change(session, activity, recent)
    if change is None:
        return None
    similar = [other for other in recent if _is_similar(activity, other)]
    usual = median(_speed(other) / other.average_heart_rate for other in similar)
    expected = usual * activity.average_heart_rate
    seconds = 1000 / _speed(activity) - 1000 / expected
    return seconds, change, len(similar)


# ----------------------------------------------------------------------
# Verdict et points marquants
# ----------------------------------------------------------------------


def _join(*sentences: str | None) -> str | None:
    return " ".join(sentence for sentence in sentences if sentence) or None


def _endurance_goal(
    session: TrainingSession,
    activity: Activity,
    goal: SessionGoalAnalysis,
    context: DebriefContext,
    excuse: str | None,
) -> SessionGoalAnalysis:
    metrics = {metric.key: metric for metric in goal.metrics}
    duration = metrics.get("duration")
    easy = session.type in CEILING_SESSION_TYPES

    if easy:
        sentences = [
            _intensity_sentence(session, activity, metrics, excuse),
            _duration_sentence(duration),
        ]
        text = " ".join(sentence for sentence in sentences if sentence)
        debriefing = text or goal.debriefing
        strengths: list[str] = []
        attention: list[str] = []
    else:
        # Séance continue à intensité imposée : l'analyse d'origine
        # (temps dans la zone) reste juste et chiffrée.
        debriefing = goal.debriefing
        strengths, attention = [], []

    drift = context.drift_percent
    if drift is not None:
        if -LOW_DRIFT_PERCENT < drift < LOW_DRIFT_PERCENT:
            strengths.append(
                f"Dérive cardiaque faible ({_signed(drift)} %) : ta FC est "
                "restée stable pour la même allure."
            )
        elif drift > MARKED_DRIFT_PERCENT:
            cause = (
                "la chaleur y est sans doute pour beaucoup, bois dès le début."
                if _is_hot(context.weather)
                else "départ trop rapide, hydratation ou fatigue, les causes "
                "les plus fréquentes."
            )
            attention.append(
                f"Dérive cardiaque marquée ({_signed(drift)} %) : {cause}"
            )

    too_hard = _too_hard(session, goal)
    split = context.split_percent
    if split is not None:
        if split >= 2 and too_hard:
            attention.append(
                f"Tu as accéléré de {round(split)} % en deuxième moitié : c'est "
                "sans doute là que la FC a trop monté."
            )
        elif split >= 2:
            strengths.append(
                f"Deuxième moitié plus rapide de {round(split)} % : effort bien réparti."
            )
        elif split <= -5:
            attention.append(
                f"Ralentissement de {round(-split)} % en deuxième moitié : "
                "pars un peu plus doucement."
            )

    feel = context.feel_level
    if feel is not None and easy:
        if feel <= 2:
            strengths.append(
                f"Ressenti « {context.feel_label} » malgré une FC un peu haute : bon signe."
                if too_hard
                else f"Ressenti « {context.feel_label} » : c'est ce qu'on cherche "
                "sur une séance facile."
            )
        elif feel >= 4:
            attention.append(
                f"Ressenti « {context.feel_label} » sur une séance facile : "
                "signe de fatigue accumulée."
            )

    return replace(
        goal,
        strengths=tuple(strengths),
        attention_points=tuple(attention),
        debriefing=debriefing,
    )


def _intervals_goal(
    goal: SessionGoalAnalysis,
    context: DebriefContext,
) -> SessionGoalAnalysis:
    """Garde les points que le texte chiffré n'a pas déjà dits."""

    told = {
        metric.message
        for metric in goal.metrics
        if metric.message and _told_in_text(metric)
    }
    strengths = [text for text in goal.strengths if text not in told]
    attention = [text for text in goal.attention_points if text not in told]

    feel = context.feel_level
    if feel is not None:
        if feel <= 2:
            strengths.append(
                f"Séance exigeante mais ressentie « {context.feel_label} » : tu es en forme."
            )
        elif feel == 5:
            attention.append(
                f"Ressenti « {context.feel_label} » : la séance t'a coûté cher."
            )
    return replace(
        goal,
        strengths=tuple(strengths),
        attention_points=tuple(attention),
    )


def _told_in_text(metric: GoalMetricAssessment) -> bool:
    if metric.actual_value is None:
        return False
    if metric.key == "work_duration":
        return metric.target_minimum is not None
    return metric.key in {
        "repetition_count",
        "recovery_duration",
        "repetition_regularity",
    }


def _judged(metric: GoalMetricAssessment | None) -> bool:
    return (
        metric is not None
        and metric.actual_value is not None
        and metric.status is not GoalComplianceStatus.NOT_USED
    )


def _intensity_sentence(
    session: TrainingSession,
    activity: Activity,
    metrics: dict[str, GoalMetricAssessment],
    excuse: str | None,
) -> str | None:
    target = heart_rate_target(session)
    if target is None:
        return None
    ceiling = round(target[1])

    metric = metrics.get("time_under_heart_rate_ceiling")
    if not _judged(metric):
        average = activity.average_heart_rate
        if not average:
            return None
        if average <= ceiling:
            return (
                f"FC moyenne de {round(average)} bpm, sous le plafond prévu de "
                f"{ceiling} bpm (sans le détail de la sortie, je ne peux pas "
                "juger plus finement)."
            )
        return (
            f"FC moyenne de {round(average)} bpm, au-dessus du plafond prévu "
            f"de {ceiling} bpm : séance trop appuyée pour une sortie facile."
        )

    under = metric.actual_value
    if metric.status is GoalComplianceStatus.OK:
        text = (
            f"Intensité bien maîtrisée : {_percent(under)} du temps sous "
            f"{ceiling} bpm, le plafond prévu."
        )
        inside = metrics.get("time_in_heart_rate_target")
        if (
            inside is not None
            and inside.actual_value is not None
            and inside.actual_value < 50
            and under - inside.actual_value >= 40
        ):
            text += (
                " Ta FC est souvent restée sous la zone visée : en endurance, "
                "ce n'est pas un défaut."
            )
        return text

    above = 100 - under
    if metric.status is GoalComplianceStatus.ATTENTION:
        text = (
            f"Séance un peu trop appuyée : {_percent(above)} du temps au-dessus "
            f"de {ceiling} bpm, le plafond prévu."
        )
    else:
        text = (
            f"Séance trop appuyée : {_percent(above)} du temps au-dessus de "
            f"{ceiling} bpm, le plafond prévu pour qu'elle reste facile."
        )
    if excuse is not None:
        text += f" {excuse}"
    return text


def _duration_sentence(metric: GoalMetricAssessment | None) -> str | None:
    if not _judged(metric) or metric.target_minimum is None:
        return None
    actual, target = metric.actual_value, metric.target_minimum
    if metric.status is GoalComplianceStatus.OK:
        return f"Durée respectée : {_minutes(actual)} pour {_minutes(target)} prévues."
    gap = abs(metric.delta_percent or 0)
    direction = "de plus" if actual > target else "de moins"
    return (
        f"Tu as couru {_minutes(actual)} pour {_minutes(target)} prévues, "
        f"soit {round(gap)} % {direction}."
    )


def _excuse(climb: float | None, weather: dict | None) -> str | None:
    hilly = climb is not None and climb >= HILLY_METERS_PER_KM
    hot = _is_hot(weather)
    if hilly and hot:
        return "Le relief et la chaleur expliquent une partie de l'écart."
    if hilly:
        return "Le relief explique une partie de l'écart."
    if hot:
        return "La chaleur explique une partie de l'écart."
    return None


# ----------------------------------------------------------------------
# Contexte
# ----------------------------------------------------------------------


def _context_lines(context: DebriefContext, climb: float | None) -> Iterable[str]:
    if climb is not None and climb >= HILLY_METERS_PER_KM:
        yield (
            f"Parcours vallonné : {round(climb)} m de D+ par km, la FC monte "
            "plus vite et l'allure brute compte peu."
        )

    weather = context.weather or {}
    temperature = weather.get("temperature_c")
    if temperature is not None:
        if _is_hot(weather):
            yield (
                f"Chaleur ({round(temperature)} °C) : à effort égal, la FC est "
                "plus haute de quelques battements."
            )
        elif temperature <= COLD_CELSIUS:
            yield f"Froid ({round(temperature)} °C) : mise en route plus lente."
    wind = weather.get("wind_speed_kmh")
    if wind is not None and wind >= WINDY_KMH:
        yield f"Vent soutenu ({round(wind)} km/h) : l'allure en dépend."

    if context.illness:
        yield "Maladie signalée dans ton check-in du jour."
    energy = context.energy_rating
    if energy is not None:
        if energy <= 2:
            yield f"Peu d'énergie notée ce jour-là ({energy}/5)."
        elif energy >= 4:
            yield f"Bonne énergie notée ce jour-là ({energy}/5)."
    if context.pain_rating is not None and context.pain_rating <= 2:
        yield f"Gêne ou douleur signalée ce jour-là ({context.pain_rating}/5)."

    review = context.effect_review
    if review is not None:
        yield _join(review.text, review.advice)


def _is_hot(weather: dict | None) -> bool:
    values = [
        (weather or {}).get("temperature_c"),
        (weather or {}).get("apparent_temperature_c"),
    ]
    return any(value is not None and value >= HOT_CELSIUS for value in values)


def _climb_per_km(activity: Activity) -> float | None:
    if not activity.distance_m or activity.distance_m < 1000:
        return None
    if activity.elevation_gain_m is None:
        return None
    return activity.elevation_gain_m / (activity.distance_m / 1000)


# ----------------------------------------------------------------------
# Comparaison
# ----------------------------------------------------------------------


def _compare_outings(
    session: TrainingSession,
    activity: Activity,
    recent: tuple[Activity, ...],
) -> str | None:
    """Allure à FC proche, face aux sorties comparables récentes."""

    if efficiency_change(session, activity, recent) is None:
        return None
    similar = [other for other in recent if _is_similar(activity, other)]

    speed, heart_rate = _speed(activity), activity.average_heart_rate
    usual_speed = median(_speed(other) for other in similar)
    usual_heart_rate = median(other.average_heart_rate for other in similar)
    usual_efficiency = median(
        _speed(other) / other.average_heart_rate for other in similar
    )
    change = (speed / heart_rate / usual_efficiency - 1) * 100

    if change >= PROGRESS_PERCENT:
        verdict = "Tu vas plus vite pour le même effort : c'est un progrès."
    elif change <= -PROGRESS_PERCENT:
        verdict = (
            "Un peu moins efficace que d'habitude : sur une seule sortie, "
            "rien d'inquiétant."
        )
    else:
        verdict = "Tu es à ton niveau habituel."
    return (
        f"Allure équivalente à plat : {_pace(speed)} à {round(heart_rate)} bpm, "
        f"contre {_pace(usual_speed)} "
        f"à {round(usual_heart_rate)} bpm sur tes {len(similar)} sorties "
        f"comparables des 3 derniers mois. {verdict}"
    )


def efficiency_change(
    session: TrainingSession,
    activity: Activity,
    recent: tuple[Activity, ...],
) -> float | None:
    """Vitesse / FC face aux sorties comparables récentes, en % (None : pas assez)."""

    if session.type not in CEILING_SESSION_TYPES or not _comparable_data(activity):
        return None
    similar = [other for other in recent if _is_similar(activity, other)]
    if len(similar) < COMPARISON_MINIMUM:
        return None
    usual = median(_speed(other) / other.average_heart_rate for other in similar)
    return (_speed(activity) / activity.average_heart_rate / usual - 1) * 100


def repetition_change(
    session: TrainingSession,
    metrics: dict[str, GoalMetricAssessment],
    previous: tuple[RepetitionSummary, ...],
) -> float | None:
    """Vitesse des répétitions face à la dernière séance du même format, en %."""

    if session.type in _HILL_TYPES:
        return None
    current = repetition_summary(session.date, metrics)
    speed = _repetition_speed(current)
    if speed is None:
        return None
    for other in previous:
        other_speed = _repetition_speed(other)
        if other_speed is not None and _same_format(current, other):
            return (speed / other_speed - 1) * 100
    return None


def _speed(activity: Activity) -> float:
    """Vitesse équivalente à plat : 100 m de D+ comptent pour 1 km."""

    climb = activity.elevation_gain_m or 0
    return (activity.distance_m + climb * 10) / activity.moving_time_seconds


def _comparable_data(activity: Activity) -> bool:
    return bool(
        activity.sport_type in _SPORT_FAMILIES
        and activity.distance_m
        and activity.distance_m >= 2000
        and activity.moving_time_seconds
        and activity.average_heart_rate
    )


def _is_similar(activity: Activity, other: Activity) -> bool:
    if other.id == activity.id or not _comparable_data(other):
        return False
    if other.start_at >= activity.start_at:
        return False
    if _SPORT_FAMILIES[other.sport_type] != _SPORT_FAMILIES[activity.sport_type]:
        return False
    ratio = other.moving_time_seconds / activity.moving_time_seconds
    low, high = COMPARISON_DURATION
    if not low <= ratio <= high:
        return False
    if abs(other.average_heart_rate - activity.average_heart_rate) > COMPARISON_HEART_RATE:
        return False
    return abs((_climb_per_km(other) or 0) - (_climb_per_km(activity) or 0)) <= COMPARISON_CLIMB


def _compare_repetitions(
    session: TrainingSession,
    metrics: dict[str, GoalMetricAssessment],
    previous: tuple[RepetitionSummary, ...],
) -> str | None:
    """Allure des répétitions, face à la dernière séance de même format."""

    # En côte, l'allure dépend d'abord de la pente choisie.
    if session.type in _HILL_TYPES:
        return None
    current = repetition_summary(session.date, metrics)
    speed = _repetition_speed(current)
    if speed is None:
        return None
    for other in previous:
        other_speed = _repetition_speed(other)
        if other_speed is None or not _same_format(current, other):
            continue
        change = (speed / other_speed - 1) * 100
        if change >= 1:
            verdict = "tu vas plus vite."
        elif change <= -1:
            verdict = "un peu moins vite cette fois."
        else:
            verdict = "même niveau."
        return (
            f"{_pace(speed)} de moyenne sur les répétitions, contre "
            f"{_pace(other_speed)} à la dernière séance du même format "
            f"({_day(other.date)}) : {verdict}"
        )
    return None


def repetition_summary(
    day: date,
    metrics: dict[str, GoalMetricAssessment] | dict[str, dict],
) -> RepetitionSummary:
    """Accepte les métriques du moteur ou celles relues en base."""

    def read(key: str, name: str) -> float | None:
        metric = metrics.get(key)
        if metric is None:
            return None
        return metric.get(name) if isinstance(metric, dict) else getattr(metric, name)

    return RepetitionSummary(
        date=day,
        target_duration=read("work_duration", "target_minimum"),
        target_distance=read("work_distance", "target_minimum"),
        duration=read("work_duration", "actual_value"),
        distance=read("work_distance", "actual_value"),
    )


def _repetition_speed(summary: RepetitionSummary) -> float | None:
    if not summary.duration or not summary.distance:
        return None
    return summary.distance / summary.duration


def _same_format(current: RepetitionSummary, other: RepetitionSummary) -> bool:
    if current.target_distance and other.target_distance:
        return abs(current.target_distance / other.target_distance - 1) <= 0.05
    if current.target_distance or other.target_distance:
        return False
    if current.target_duration and other.target_duration:
        return abs(current.target_duration / other.target_duration - 1) <= 0.05
    return False


# ----------------------------------------------------------------------
# Suite
# ----------------------------------------------------------------------


def _next_step(
    session: TrainingSession,
    activity: Activity,
    goal: SessionGoalAnalysis,
    context: DebriefContext,
) -> str | None:
    """Un seul conseil, relié à la prochaine séance prévue."""

    correction = (
        context.repetitions.advice
        if context.repetitions is not None
        else _correction(session, goal)
    )
    parts = [correction, _next_session_advice(session, activity, goal, context)]
    return " ".join(part for part in parts if part) or None


def _too_hard(session: TrainingSession, goal: SessionGoalAnalysis) -> bool:
    if session.type not in CEILING_SESSION_TYPES:
        return False
    metric = next(
        (item for item in goal.metrics if item.key == "time_under_heart_rate_ceiling"),
        None,
    )
    return _judged(metric) and metric.status is not GoalComplianceStatus.OK


def _correction(session: TrainingSession, goal: SessionGoalAnalysis) -> str | None:
    if _too_hard(session, goal):
        target = heart_rate_target(session)
        return (
            "Sur ta prochaine sortie facile, ralentis dès que tu passes "
            f"{round(target[1])} bpm, quitte à marcher en montée."
        )
    if goal.goal_type is GoalType.INTERVALS:
        metric = next((item for item in goal.metrics if item.key == "work_duration"), None)
        if (
            _judged(metric)
            and metric.status is not GoalComplianceStatus.OK
            and metric.delta
        ):
            if metric.delta < 0:
                return (
                    "La prochaine fois, retiens-toi sur les premières "
                    "répétitions : plus vite que prévu, ce n'est plus le même travail."
                )
            return (
                "La prochaine fois, allonge l'échauffement pour entrer plus "
                "vite dans l'allure prévue."
            )
    return None


def _next_session_advice(
    session: TrainingSession,
    activity: Activity,
    goal: SessionGoalAnalysis,
    context: DebriefContext,
) -> str | None:
    following = context.next_session
    painful = context.illness or (
        context.pain_rating is not None and context.pain_rating <= 2
    )
    feel = context.feel_level
    tired = feel == 5 or (
        feel == 4 and session.type in CEILING_SESSION_TYPES
    )
    if following is None:
        if painful:
            return "Repose-toi tant que la gêne est là, et signale-la dans ton check-in."
        if tired:
            return "Prends au moins une journée facile avant de repartir."
        return None

    intro = f"Prochaine séance : « {following.title} », {_day(following.date)}."
    if painful:
        return (
            f"{intro} Si ça ne va pas mieux ce jour-là, dis-le dans ton "
            "check-in avant de partir : elle sera adaptée."
        )
    if tired:
        return (
            f"{intro} Si la fatigue est encore là, note-la dans ton check-in : "
            "elle sera allégée."
        )

    minutes = (activity.moving_time_seconds or 0) / 60
    costly = goal.goal_type is GoalType.INTERVALS or minutes >= LONG_MINUTES
    close = (following.date - session.date).days <= 1

    if following.type in _DEMANDING_TYPES:
        if costly and close:
            return (
                f"{intro} Elle arrive vite après un gros effort : échauffe-toi "
                "longuement et renonce à l'intensité si les jambes sont lourdes."
            )
        return f"{intro} C'est une séance clé : arrives-y avec des jambes fraîches."
    if following.type in _STRENGTH_TYPES:
        if costly and close and following.type == "strength_lower_body":
            return f"{intro} Garde des charges légères, tes jambes auront déjà travaillé."
        return intro
    if following.type == "long_endurance":
        return f"{intro} Pars doucement et prévois de quoi boire et manger."
    if following.type in CEILING_SESSION_TYPES and not _too_hard(session, goal):
        target = heart_rate_target(following)
        if target is not None:
            return f"{intro} Reste sous {round(target[1])} bpm."
    return intro


# ----------------------------------------------------------------------
# Mise en forme
# ----------------------------------------------------------------------


def _percent(value: float) -> str:
    return f"{round(value)} %"


def _signed(value: float) -> str:
    return f"{value:+.1f}".replace(".", ",")


def _minutes(value: float) -> str:
    total = round(value)
    if total < 60:
        return f"{total} min"
    return f"{total // 60} h {total % 60:02d}"


def _pace(speed: float) -> str:
    seconds = round(1000 / speed)
    return f"{seconds // 60}'{seconds % 60:02d}/km"


def _day(value: date) -> str:
    number = "1er" if value.day == 1 else str(value.day)
    return f"{_DAYS[value.weekday()]} {number} {_MONTHS[value.month - 1]}"
