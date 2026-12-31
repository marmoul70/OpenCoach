"""Le mot du coach après une séance : interpréter, pas relire les chiffres.

Structure fixe et courte :
- un verdict en une phrase (la séance a-t-elle fait son travail ?) ;
- « À retenir » : deux points au plus, des explications, jamais un chiffre
  déjà affiché sur la page ;
- « Pour la suite » : une seule action, reliée à la prochaine séance.

Chaque point porte une étiquette (``tags``) reprise par le bilan de la
semaine. Règles pures et déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.coaching.coach_reading import Reading
from opencoach.coaching.repetition_paces import RepetitionReview
from opencoach.coaching.training_effect import EffectReview
from opencoach.models import Activity, TrainingSession
from opencoach.training.session_execution.goal_analysis.models import (
    GoalComplianceStatus,
    GoalType,
    SessionGoalAnalysis,
)
from opencoach.training.session_execution.intensity import (
    CEILING_SESSION_TYPES,
    heart_rate_target,
)

HILLY_METERS_PER_KM = 15
HOT_CELSIUS = 24
COLD_CELSIUS = 3
LONG_MINUTES = 90
LOW_DRIFT_PERCENT = 5
MARKED_DRIFT_PERCENT = 10
FADE_PERCENT = 5
PROGRESS_PERCENT = 3
# Sortie facile ou longue courue sous cette part de la durée prévue : écourtée.
CUT_SHORT_SHARE = 0.75
HALF_SHARE = 0.5
# Plus longue que prévu : au-delà de 15 % et d'au moins 10 min.
TOO_LONG_SHARE = 1.15
TOO_LONG_MINUTES = 10
# Plus longue sortie récente : regardée sur six semaines.
LONGEST_WINDOW_DAYS = 42
MAX_POINTS = 2

DEMANDING_TYPES = frozenset({
    "threshold", "vo2max", "speed_development", "uphill_strength",
    "uphill_strength_endurance", "uphill_threshold", "downhill_specificity",
    "race_specific", "aerobic_endurance",
})
STRENGTH_TYPES = frozenset({"strength_lower_body", "strength_core"})

LABELS = {
    "aerobic_easy": "sortie facile",
    "recovery": "récupération",
    "return_to_running": "reprise",
    "long_endurance": "sortie longue",
    "aerobic_endurance": "seuil 1",
    "tempo": "tempo",
    "threshold": "seuil",
    "uphill_threshold": "seuil en côte",
    "vo2max": "VMA",
    "speed_development": "vitesse",
    "uphill_strength": "côtes",
    "uphill_strength_endurance": "côtes",
    "downhill_specificity": "descente",
    "race_specific": "allure course",
    "strength_lower_body": "renforcement",
    "strength_core": "renforcement",
}

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")


@dataclass(frozen=True, slots=True)
class NoteFacts:
    """Ce que le débrief sait de la séance, déjà calculé ailleurs."""

    climb_per_km: float | None = None
    temperature_c: float | None = None
    drift_percent: float | None = None
    # Négatif : deuxième moitié plus lente.
    split_percent: float | None = None
    feel_level: int | None = None
    energy_rating: int | None = None
    pain_rating: int | None = None
    illness: bool = False
    # Efficacité (vitesse / FC) face aux sorties comparables, en %.
    efficiency_change: float | None = None
    # Vitesse des répétitions face à la dernière séance du même format, en %.
    repetition_change: float | None = None
    repetitions: RepetitionReview | None = None
    effect: EffectReview | None = None
    aerobic_effect: float | None = None
    next_session: TrainingSession | None = None
    # « recovery » pour une semaine allégée.
    week_type: str | None = None
    race_name: str | None = None
    race_day: date | None = None
    # Plus longue sortie à pied des six semaines d'avant, en minutes.
    longest_recent_minutes: float | None = None
    # « Ta forme » et « Face à ta course », déjà rédigés (coach_reading).
    form: Reading | None = None
    race: Reading | None = None
    # FC écartée parce que peu fiable : pourquoi, dit à l'athlète (``heart_rate_quality``).
    heart_rate_issue: str | None = None


@dataclass(frozen=True, slots=True)
class _Point:
    priority: int
    text: str
    tag: str | None = None
    # Même sujet qu'une lecture de coach_reading : « drift », « efficiency », « reps », « race ».
    about: str | None = None


def session_label(session_type: str | None) -> str:
    return LABELS.get(str(session_type or ""), "séance")


def longest_recent_run_minutes(activity: Activity, recent: tuple[Activity, ...], *, before: date) -> float | None:
    """Plus longue sortie à pied des six semaines avant la séance (hors celle-ci)."""

    from opencoach.training.activity_segments import is_running_sport

    start = before - timedelta(days=LONGEST_WINDOW_DAYS)
    minutes = [
        (item.moving_time_seconds or item.elapsed_time_seconds or 0) / 60
        for item in recent
        if item.id != activity.id
        and is_running_sport(item.sport_type)
        and start <= (item.start_at_local or item.start_at).date() < before
    ]
    return max(minutes, default=None) or None


def build_coach_note(
    *,
    session: TrainingSession,
    activity: Activity,
    goal: SessionGoalAnalysis,
    facts: NoteFacts,
) -> dict | None:
    """Le mot du coach, prêt à être gardé avec le débrief ; None hors course à pied."""

    if goal.goal_type not in (GoalType.ENDURANCE, GoalType.INTERVALS):
        return None
    status = {
        GoalComplianceStatus.OK: "success",
        GoalComplianceStatus.ATTENTION: "partial",
        GoalComplianceStatus.NON_COMPLIANT: "missed",
    }.get(goal.overall_status, "partial")
    minutes = (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60
    too_fast = _too_fast(session, goal)
    reserve = _has_reserve(facts.repetitions)

    candidates = sorted(
        (
            _endurance_points(session, minutes, too_fast, facts)
            if goal.goal_type is GoalType.ENDURANCE
            else _interval_points(session, facts)
        ) + _common_points(session, status, facts),
        key=lambda point: -point.priority,
    )
    # Une idée déjà dite par « Ta forme » ou « Face à ta course » ne revient pas dans « À retenir ».
    said = {reading.about for reading in (facts.form, facts.race) if reading is not None}
    points = _unique([point for point in candidates if point.about not in said])

    headline = _headline(session, goal.goal_type, status, too_fast, reserve, minutes)
    summary = _summary(session, goal.goal_type, status, minutes, reserve, facts)
    if summary is None and points:
        # Séance ratée ou en partie : la raison principale tient lieu de résumé.
        summary = points.pop(0).text
    if reserve and status == "success" and goal.goal_type is GoalType.INTERVALS:
        # Le résumé dit déjà la réserve : pas deux fois la même idée.
        points = [point for point in points if point.tag != "reps_reserve"]
    shown = points[:MAX_POINTS]
    tags = sorted(
        {point.tag for point in candidates if point.tag}
        | {reading.tag for reading in (facts.form, facts.race) if reading is not None and reading.tag}
    )
    if goal.goal_type is GoalType.INTERVALS and status == "success":
        tags.append("intervals_done")

    following = facts.next_session
    return {
        "status": status,
        "headline": headline,
        "summary": summary,
        "points": [point.text for point in shown],
        "form": facts.form.text if facts.form else None,
        "race": facts.race.text if facts.race else None,
        "next_step": _next_step(session, goal.goal_type, status, minutes, too_fast, reserve, facts),
        "next_session": (
            {
                "id": str(following.id) if following.id else None,
                "date": following.date.isoformat(),
                "title": following.title,
                "duration_minutes": following.duration_minutes,
            }
            if following is not None
            else None
        ),
        "tags": tags,
    }


# --- Verdict ---------------------------------------------------------------


def _headline(
    session: TrainingSession,
    goal_type: GoalType,
    status: str,
    too_fast: bool,
    reserve: bool,
    minutes: float = 0,
) -> str:
    label = session_label(session.type)
    if goal_type is GoalType.INTERVALS:
        if status == "success":
            return f"Séance de {label} réussie" + (", avec de la réserve." if reserve else ".")
        if status == "partial":
            return f"Séance de {label} faite, mais pas tout à fait au niveau prévu."
        return "Le travail prévu n'a pas été atteint."
    if status == "success":
        if session.type == "long_endurance":
            return "Le travail d'endurance est fait."
        if session.type == "recovery":
            return "Récupération bien menée."
        if session.type in CEILING_SESSION_TYPES:
            return "Sortie facile réussie."
        return "Séance réussie : le travail prévu est fait."
    if too_fast:
        return (
            "Trop rapide pour une sortie facile."
            if status == "missed"
            else "Séance faite, mais un peu trop appuyée pour une sortie facile."
        )
    label = session_label(session.type)
    if _cut_short(session, minutes):
        return f"{label.capitalize()} faite, mais écourtée."
    if _too_long(session, minutes):
        return f"{label.capitalize()} faite, mais plus longue que prévu."
    return "Séance faite, pas tout à fait comme prévu."


def _cut_short(session: TrainingSession, minutes: float) -> bool:
    planned = session.duration_minutes or 0
    return planned >= 20 and 0 < minutes < planned * CUT_SHORT_SHARE


def _too_long(session: TrainingSession, minutes: float) -> bool:
    planned = session.duration_minutes or 0
    return planned >= 20 and minutes > planned * TOO_LONG_SHARE and minutes - planned >= TOO_LONG_MINUTES


def _summary(
    session: TrainingSession,
    goal_type: GoalType,
    status: str,
    minutes: float,
    reserve: bool,
    facts: NoteFacts,
) -> str | None:
    if status != "success":
        return None
    if goal_type is GoalType.INTERVALS:
        if reserve:
            return "La dernière répétition est la plus rapide : tu peux en faire plus la prochaine fois."
        return "Les répétitions sont au niveau prévu : c'est ce qui fait progresser."
    if session.type == "long_endurance" or minutes >= LONG_MINUTES:
        where = []
        if _hilly(facts):
            where.append("sur un parcours exigeant")
        if _hot(facts):
            where.append("par la chaleur")
        tail = f" {' et '.join(where)}" if where else ""
        return f"Tu as tenu la durée en restant en aisance{tail}."
    if session.type == "recovery":
        return "Juste ce qu'il faut pour récupérer, sans rien ajouter à la fatigue."
    if session.type in CEILING_SESSION_TYPES:
        return "C'est ce volume tranquille qui construit ton endurance."
    return None


# --- À retenir -------------------------------------------------------------


def _endurance_points(
    session: TrainingSession,
    minutes: float,
    too_fast: bool,
    facts: NoteFacts,
) -> list[_Point]:
    points: list[_Point] = []
    easy = session.type in CEILING_SESSION_TYPES
    excuse = _excuse(facts)

    if too_fast:
        if excuse:
            points.append(_Point(9, f"{excuse} explique en partie la FC plus haute : ce n'est pas un manque de forme."))
        else:
            points.append(_Point(
                10,
                "Tu as passé trop de temps au-dessus de ta zone : une sortie facile "
                "courue trop vite fatigue sans faire progresser davantage.",
                "easy_too_fast",
            ))

    planned = session.duration_minutes or 0
    if planned >= 20 and minutes > 0 and minutes < planned * CUT_SHORT_SHARE:
        if minutes < planned * HALF_SHARE:
            text = (
                "Tu as couru moins de la moitié du temps prévu : c'est la durée qui construit "
                "l'endurance. Si le temps manque, dis-le dans « Pas le temps de tout faire ? »"
                " ; si c'était la fatigue, note-le dans ton ressenti."
            )
        else:
            text = (
                "Sortie plus courte que prévu : sur une fois, rien de grave. Si le temps te "
                "manque souvent, dis-le dans « Pas le temps de tout faire ? »."
            )
        points.append(_Point(8, text, "cut_short"))

    if _too_long(session, minutes):
        extra = round(minutes - planned)
        if facts.week_type == "recovery":
            text = (
                f"{extra} min de plus que prévu, en semaine allégée : elle sert à encaisser le travail "
                "des semaines d'avant. Même si tu te sens bien, garde la durée prévue : c'est là que tu progresses."
            )
        elif session.type == "long_endurance":
            text = (
                f"{extra} min de plus que prévu : la sortie longue progresse un peu à chaque semaine de "
                "charge. L'allonger de toi-même ajoute de la fatigue sans te faire progresser plus vite."
            )
        else:
            text = (
                f"{extra} min de plus que prévu : rien de grave, mais ce temps en plus s'ajoute à la "
                "fatigue de la semaine. Garde de la fraîcheur pour les séances clés."
            )
        points.append(_Point(8, text, "too_long"))

    longest = facts.longest_recent_minutes
    if (
        session.type == "long_endurance"
        and longest is not None
        and minutes > longest + 5
        and not _cut_short(session, minutes)
    ):
        text = "Ta plus longue sortie de ces six dernières semaines"
        days = (facts.race_day - session.date).days if facts.race_day else None
        if facts.race_name and days is not None and days > 0:
            text += f" : c'est ce fond qui comptera sur {facts.race_name} (J-{days})."
        else:
            text += " : ton endurance de fond se construit."
        points.append(_Point(7, text, "long_progress", "race"))

    change = facts.efficiency_change
    if change is not None and easy:
        if change >= PROGRESS_PERCENT:
            points.append(_Point(
                9,
                "À effort égal, tu vas plus vite que sur tes sorties comparables de ces "
                "trois derniers mois : ton endurance de base progresse.",
                "endurance_progress",
                "efficiency",
            ))
        elif change <= -PROGRESS_PERCENT:
            points.append(_Point(
                3,
                "Un peu moins efficace que d'habitude : sur une seule sortie, rien "
                "d'inquiétant. À surveiller si ça se répète.",
                "efficiency_down",
                "efficiency",
            ))

    long = session.type == "long_endurance" or minutes >= LONG_MINUTES
    drift, split = facts.drift_percent, facts.split_percent
    if long and split is not None and split <= -FADE_PERCENT:
        if _hilly(facts) or _cold(facts) or _hot(facts):
            cause = "du relief" if _hilly(facts) else ("de la chaleur" if _hot(facts) else "du froid")
            calm = drift is not None and drift < LOW_DRIFT_PERCENT
            points.append(_Point(
                8,
                f"Le ralentissement de fin vient surtout {cause}"
                + (", pas d'un manque de fond : ta FC n'a presque pas dérivé." if calm else ".")
                + " Garde ce départ prudent.",
                # Repris par le bilan si la prochaine course a du relief.
                "long_fade_terrain" if _hilly(facts) else None,
            ))
        elif drift is not None and drift >= MARKED_DRIFT_PERCENT:
            points.append(_Point(
                9,
                "Tu as ralenti en fin de sortie et ta FC a dérivé : il t'a manqué de "
                "l'énergie. Mange et bois dès la première heure.",
                "long_fade",
            ))
        else:
            points.append(_Point(
                8,
                "Tu as ralenti en deuxième moitié : pars un peu plus doucement pour "
                "finir aussi bien que tu as commencé.",
                "long_fade",
            ))
    elif long and drift is not None and drift < LOW_DRIFT_PERCENT:
        points.append(_Point(6, "Ta FC est restée stable jusqu'au bout : tu tiens bien la durée.", "long_solid", "drift"))
    elif long and drift is not None and drift >= MARKED_DRIFT_PERCENT:
        points.append(_Point(
            7,
            "Ta FC a dérivé en deuxième moitié : bois régulièrement et mange avant d'en avoir besoin.",
            "long_fade",
            "drift",
        ))

    if easy and facts.feel_level is not None and facts.feel_level >= 4:
        points.append(_Point(
            9,
            "Tu l'as trouvée dure alors qu'elle était facile : un signe de fatigue. "
            "Soigne ton sommeil cette semaine.",
            "tired",
        ))

    effect = facts.effect
    if effect is not None and effect.verdict == "too_hard":
        points.append(_Point(7, "La montre la classe plus dure que prévu : elle a pesé sur ta récupération.", "effect_too_hard"))
    elif long and facts.aerobic_effect is not None and facts.aerobic_effect >= 4:
        points.append(_Point(5, "Grosse séance pour ton endurance : ton corps a besoin de 48 h avant le prochain effort soutenu."))
    return points


def _interval_points(session: TrainingSession, facts: NoteFacts) -> list[_Point]:
    points: list[_Point] = []
    review = facts.repetitions
    if review is not None and review.rows:
        first, last = review.rows[0], review.rows[-1]
        if first.status == "fast" and last.status == "slow":
            points.append(_Point(
                10,
                "Départ trop rapide : les dernières répétitions ont baissé. Pars au bas "
                "de la fourchette sur les premières.",
                "reps_fade",
            ))
        elif review.missed:
            points.append(_Point(9, review.advice, "reps_off"))
        elif _has_reserve(review):
            points.append(_Point(
                9,
                "Tu as fini plus vite que tu n'as commencé : tu étais dans la cible avec "
                "de la marge.",
                "reps_reserve",
            ))
        rates = [row.heart_rate for row in review.rows if row.heart_rate]
        if len(rates) >= 3 and rates[-1] > rates[0] and not review.missed:
            points.append(_Point(
                5,
                "Ta FC a monté de répétition en répétition sans s'emballer : tu étais "
                "bien au niveau visé, pas au-dessus.",
            ))

    change = facts.repetition_change
    if change is not None:
        if change >= 1:
            points.append(_Point(8, "Plus rapide qu'à ta dernière séance du même format : tu progresses.", "reps_progress", "reps"))
        elif change <= -1:
            points.append(_Point(4, "Un peu moins vite qu'à ta dernière séance du même format : rien d'alarmant sur une séance.", "reps_slower", "reps"))

    effect = facts.effect
    if effect is not None and effect.verdict == "too_soft":
        points.append(_Point(
            7,
            "La montre la juge légère pour ce travail : engage-toi davantage sur chaque "
            "répétition, quitte à en faire une de moins.",
            "effect_too_soft",
        ))
    elif effect is not None and effect.verdict == "too_hard":
        points.append(_Point(
            6,
            "La montre la classe plus dure que prévu : tiens le bas de la fourchette "
            "pour travailler ce qui est visé, sans fatigue en plus.",
            "effect_too_hard",
        ))
    if facts.feel_level == 5:
        points.append(_Point(6, "Tu as fini épuisé : la séance était trop dure ce jour-là.", "tired"))
    return points


def _common_points(session: TrainingSession, status: str, facts: NoteFacts) -> list[_Point]:
    points: list[_Point] = []
    if facts.heart_rate_issue:
        points.append(_Point(
            10,
            f"Je n'ai pas tenu compte de ta FC : {facts.heart_rate_issue}. Séance jugée à l'allure et à la durée ; "
            "vérifie que la montre est bien serrée, un doigt au-dessus de l'os du poignet.",
            "hr_unreliable",
        ))
    if facts.illness or (facts.pain_rating is not None and facts.pain_rating <= 2):
        points.append(_Point(
            11,
            "Tu as signalé une gêne ou une maladie ce jour-là : si elle dure, dis-le dans "
            "ton ressenti avant la prochaine séance.",
            "pain",
        ))
    elif status == "success" and facts.energy_rating is not None and facts.energy_rating <= 2:
        points.append(_Point(7, "Malgré peu d'énergie ce matin, le travail est fait. Ne force pas demain.", "tired"))
    return points


# --- Pour la suite -----------------------------------------------------------


def _next_step(
    session: TrainingSession,
    goal_type: GoalType,
    status: str,
    minutes: float,
    too_fast: bool,
    reserve: bool,
    facts: NoteFacts,
) -> str:
    parts: list[str] = []
    long = session.type == "long_endurance" or minutes >= LONG_MINUTES
    costly = goal_type is GoalType.INTERVALS or long
    painful = facts.illness or (facts.pain_rating is not None and facts.pain_rating <= 2)

    if long:
        parts.append("Mange des glucides et des protéines dans l'heure, et dors bien.")
    if goal_type is GoalType.INTERVALS and status == "success" and reserve:
        parts.append(f"Le prochain {session_label(session.type)} sera un peu plus long : le programme progresse avec les séances faites.")

    following = facts.next_session
    if painful:
        parts.append("Repose-toi tant que la gêne est là.")
    elif following is not None:
        parts.append(_next_session_tip(session, following, costly, too_fast))
    elif session.date.weekday() == 6:
        parts.append("Ton programme de la semaine prochaine arrive ce soir, avec le bilan de la semaine.")
    elif facts.feel_level is not None and facts.feel_level >= 4:
        parts.append("Prends au moins une journée facile avant de repartir.")
    if not parts:
        parts.append("Récupère bien : rien de dur avant la prochaine séance.")
    return " ".join(parts[:2])


def _next_session_tip(
    session: TrainingSession,
    following: TrainingSession,
    costly: bool,
    too_fast: bool,
) -> str:
    gap = (following.date - session.date).days
    day = "Demain" if gap == 1 else _day(following.date).capitalize()
    if following.type in DEMANDING_TYPES:
        if costly and gap <= 1:
            return (
                f"{day}, {following.title.lower()} arrive vite : échauffe-toi longuement ; si les "
                "jambes sont lourdes, inverse-la avec une séance plus facile."
            )
        return f"{day}, {following.title.lower()} : une séance clé. D'ici là, rien de dur pour y arriver frais."
    if following.type == "long_endurance":
        return f"{day}, sortie longue : pars doucement et emporte de quoi boire et manger."
    if following.type == "strength_lower_body" and costly and gap <= 1:
        return f"{day}, renforcement : garde des charges légères, tes jambes ont déjà travaillé."
    if following.type in STRENGTH_TYPES:
        return f"{day}, renforcement : la qualité du mouvement avant la charge."
    if following.type in CEILING_SESSION_TYPES:
        target = heart_rate_target(following)
        if too_fast and target is not None:
            return f"{day}, ralentis dès que tu passes {round(target[1])} bpm, quitte à marcher en montée."
        if costly:
            return f"{day}, l'endurance facile reste vraiment facile : marche les montées si la FC grimpe."
        if target is not None:
            return f"{day}, même consigne : reste sous {round(target[1])} bpm."
    return f"Prochaine séance {_day(following.date)} : {following.title.lower()}."


# --- Outils ------------------------------------------------------------------


def _too_fast(session: TrainingSession, goal: SessionGoalAnalysis) -> bool:
    if session.type not in CEILING_SESSION_TYPES:
        return False
    metric = next((item for item in goal.metrics if item.key == "time_under_heart_rate_ceiling"), None)
    return (
        metric is not None
        and metric.status not in (GoalComplianceStatus.OK, GoalComplianceStatus.NOT_USED)
    )


def _has_reserve(review: RepetitionReview | None) -> bool:
    if review is None or len(review.rows) < 2 or review.missed:
        return False
    last = review.rows[-1]
    return (
        all(row.status in ("in", "fast") for row in review.rows)
        and last.pace <= min(row.pace for row in review.rows)
    )


def _hilly(facts: NoteFacts) -> bool:
    return facts.climb_per_km is not None and facts.climb_per_km >= HILLY_METERS_PER_KM


def _hot(facts: NoteFacts) -> bool:
    return facts.temperature_c is not None and facts.temperature_c >= HOT_CELSIUS


def _cold(facts: NoteFacts) -> bool:
    return facts.temperature_c is not None and facts.temperature_c <= COLD_CELSIUS


def _excuse(facts: NoteFacts) -> str | None:
    if _hot(facts):
        return "La chaleur"
    if _hilly(facts):
        return "Le relief"
    return None


def _unique(points: list[_Point]) -> list[_Point]:
    seen: set[str] = set()
    kept = []
    for point in points:
        if point.text and point.text not in seen:
            seen.add(point.text)
            kept.append(point)
    return kept


def _day(value: date) -> str:
    return _DAYS[value.weekday()]
