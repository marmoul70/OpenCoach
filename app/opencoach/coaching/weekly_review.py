"""Le bilan de la semaine du coach : ce que la semaine a apporté, et la suite.

Structure fixe :
- une phrase, la semaine dans la préparation, et quelques repères ;
- « Ce qui progresse » et « À travailler » : deux points au plus chacun ;
- « Ton corps » : ressenti et récupération en une phrase ;
- « La semaine prochaine » : ce qui change, pourquoi, et la consigne des
  séances qui comptent.

Les chiffres de la semaine (temps, charge, régularité) restent ailleurs :
ce bilan ne les recopie pas. Règles pures et déterministes.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from datetime import date, timedelta

from opencoach.coaching.coach_reading import PlannedPeak, RaceDemand, WeekVolume, race_reading, trend_reading
from opencoach.coaching.session_coach_note import DEMANDING_TYPES, STRENGTH_TYPES, session_label

PHASE_LABELS = {
    "foundation": "Fondation",
    "base": "Base",
    "build": "Développement",
    "specific": "Spécifique",
    "taper": "Affûtage",
    "recovery": "Récupération",
    "return_to_training": "Reprise",
}
TRAIL_ELEVATION_PER_KM = 20
LONG_RACE_KM = 30
_DAYS = ("Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim.")


@dataclass(frozen=True, slots=True)
class WeekSession:
    day: date
    type: str
    title: str
    duration_minutes: int | None
    status: str
    # Étiquettes du mot du coach de la séance (ou déduites d'un ancien débrief).
    tags: tuple[str, ...] = ()
    # Temps réel de la sortie associée, en minutes.
    done_minutes: float | None = None


@dataclass(frozen=True, slots=True)
class WeekPlan:
    phase: str | None
    phase_week: int | None
    week_type: str | None
    target_minutes: float | None


@dataclass(frozen=True, slots=True)
class NextRace:
    name: str
    day: date
    distance_km: float | None
    elevation_gain_m: float | None
    target_minutes: float | None = None
    expected_minutes: float | None = None
    primary: bool = True
    planned_peak: PlannedPeak | None = None


@dataclass(frozen=True, slots=True)
class WeekInputs:
    week_start: date
    today: date
    planned: int
    completed: int
    skipped: int
    supplementary: int
    key_planned: int
    key_completed: int
    sessions: tuple[WeekSession, ...] = ()
    plan: WeekPlan | None = None
    next_plan: WeekPlan | None = None
    next_sessions: tuple[WeekSession, ...] = ()
    race: NextRace | None = None
    energy_ratings: tuple[int, ...] = ()
    wellness_ratings: tuple[int, ...] = ()
    illness: bool = False
    # « slower », « faster » ou « usual » (FC de récupération), None sans relevés.
    recovery_trend: str | None = None
    # « Comment j'ai construit ta semaine » pour la semaine qui suit.
    next_shape_note: str | None = None
    # Temps de course des quatre dernières semaines (celle du bilan comprise), la plus ancienne d'abord.
    weeks: tuple[WeekVolume, ...] = ()
    # Plus longue sortie à pied des six dernières semaines et sorties de 1 h 50 ou plus sur dix.
    longest_recent_minutes: float | None = None
    fueled_long_runs: int = 0


@dataclass(frozen=True, slots=True)
class ReviewPoint:
    title: str
    text: str


@dataclass(frozen=True, slots=True)
class NextWeekSession:
    day: date
    weekday: str
    text: str


@dataclass(frozen=True, slots=True)
class WeeklyReview:
    week_start: date
    week_end: date
    show_on_today: bool
    headline: str
    summary: str
    chips: tuple[str, ...]
    progress: tuple[ReviewPoint, ...]
    work: tuple[ReviewPoint, ...]
    body: str | None
    next_title: str
    next_text: str
    next_label: str = "La semaine prochaine"
    next_sessions: tuple[NextWeekSession, ...] = field(default_factory=tuple)
    next_shape_note: str | None = None
    # « Sur 4 semaines » et « Face à ta course ».
    trend: str | None = None
    race_gap: str | None = None


def build_weekly_review(data: WeekInputs) -> WeeklyReview:
    week_end = data.week_start + timedelta(days=6)
    tags = Counter(tag for session in data.sessions for tag in session.tags)
    trail = _trail_race(data.race)
    return WeeklyReview(
        week_start=data.week_start,
        week_end=week_end,
        show_on_today=week_end <= data.today <= week_end + timedelta(days=3),
        headline=_headline(data),
        summary=_summary(data),
        next_label=_following_week(data).capitalize(),
        chips=_chips(data),
        progress=tuple(_progress(data, tags))[:2],
        work=tuple(_work(data, tags, trail))[:2],
        body=_body(data),
        next_title=_next_title(data),
        next_text=_next_text(data),
        next_sessions=tuple(_next_sessions(data, tags, trail))[:4],
        next_shape_note=data.next_shape_note,
        trend=_trend(data),
        race_gap=_race_gap(data, week_end),
    )


def _trend(data: WeekInputs) -> str | None:
    reading = trend_reading(list(data.weeks))
    return reading.text if reading else None


def _race_gap(data: WeekInputs, week_end: date) -> str | None:
    race = data.race
    if race is None or not data.weeks:
        return None
    this_week = data.weeks[-1]
    following = next((item for item in data.next_sessions if item.type == "long_endurance"), None)
    reading = race_reading(
        RaceDemand(
            race.name,
            race.day,
            race.distance_km,
            race.elevation_gain_m,
            race.target_minutes,
            expected_minutes=race.expected_minutes,
            primary=race.primary,
            planned_peak=race.planned_peak,
        ),
        today=max(week_end, data.today),
        minutes=this_week.longest_minutes,
        longest_minutes=data.longest_recent_minutes,
        next_long_day=following.day if following else None,
        next_long_minutes=following.duration_minutes if following else None,
        fueled_long_runs=data.fueled_long_runs,
    )
    return reading.text if reading else None


# --- En une phrase ---------------------------------------------------------


def _headline(data: WeekInputs) -> str:
    if data.planned == 0:
        return (
            "Semaine sans programme, mais tu as couru."
            if data.supplementary
            else "Semaine sans programme."
        )
    if data.completed == 0:
        return "Semaine blanche : aucune séance du programme."
    if data.completed >= data.planned and data.skipped == 0:
        short = len(_cut_short(data))
        if short:
            return f"Tout le programme est fait, mais {'une sortie a été écourtée' if short == 1 else f'{short} sorties ont été écourtées'}."
        return "Semaine réussie : tout le programme est fait."
    if data.key_planned and data.key_completed < data.key_planned:
        return "Semaine incomplète : une séance clé est passée à la trappe."
    return "Bonne semaine : l'essentiel est fait."


def _summary(data: WeekInputs) -> str:
    parts: list[str] = []
    when = _following_week(data)
    plan = data.plan
    if plan is not None and plan.week_type == "recovery" and data.completed:
        parts.append("Semaine allégée bien passée : c'est pendant ces semaines que ton corps encaisse le travail d'avant.")
    elif plan is not None and plan.phase in PHASE_LABELS and data.completed:
        label = PHASE_LABELS[plan.phase]
        week = f", semaine {plan.phase_week}" if plan.phase_week else ""
        validated = data.completed >= data.planned or data.key_completed >= data.key_planned
        parts.append(f"{label}{week}{' validée' if validated else ' en partie faite'}.")
    following = data.next_plan
    if following is not None:
        if following.week_type == "recovery":
            parts.append(f"On allège {when} pour que ton corps encaisse ce travail.")
        elif following.phase == "taper":
            parts.append("Place à l'affûtage : moins de volume, de la fraîcheur pour la course.")
        elif data.skipped and data.completed < data.planned:
            parts.append(f"{when.capitalize()} repart au même niveau, sans rien rattraper.")
        elif plan is not None and plan.week_type == "recovery":
            parts.append(f"On repart {when} sur une semaine de charge.")
        else:
            parts.append(f"On continue de construire {when}.")
    return " ".join(parts) or f"Le programme de {when} suit."


def _following_week(data: WeekInputs) -> str:
    """« la semaine prochaine » jusqu'au dimanche du bilan, « cette semaine » ensuite."""

    week_end = data.week_start + timedelta(days=6)
    return "cette semaine" if data.today > week_end else "la semaine prochaine"


def _chips(data: WeekInputs) -> tuple[str, ...]:
    chips = []
    if data.planned:
        extra = f" · + {data.supplementary} en plus" if data.supplementary else ""
        chips.append(f"{data.completed} séance{'s' if data.completed > 1 else ''} sur {data.planned}{extra}")
    plan = data.plan
    if plan is not None and plan.week_type == "recovery":
        chips.append("Semaine allégée")
    elif plan is not None and plan.phase in PHASE_LABELS:
        chips.append(PHASE_LABELS[plan.phase] + (f" · semaine {plan.phase_week}" if plan.phase_week else ""))
    if data.race is not None:
        days = (data.race.day - data.today).days
        if days >= 0:
            chips.append(f"J-{days} {data.race.name}")
    return tuple(chips)


# --- Ce qui progresse / À travailler ---------------------------------------


def _progress(data: WeekInputs, tags: Counter) -> list[ReviewPoint]:
    points = []
    if tags["endurance_progress"]:
        points.append(ReviewPoint(
            "Ton endurance de base.",
            "À effort égal, tu vas plus vite que sur tes sorties comparables de ces trois derniers mois.",
        ))
    quality = [s for s in data.sessions if "intervals_done" in s.tags]
    strong = [s for s in quality if {"reps_reserve", "reps_progress"} & set(s.tags)]
    if strong:
        label = session_label(strong[0].type)
        points.append(ReviewPoint(
            f"Ton {label}.",
            "Répétitions au bon niveau, avec de la réserve : la prochaine séance montera d'un cran.",
        ))
    elif quality and not tags["reps_fade"] and not tags["reps_off"]:
        label = session_label(quality[0].type)
        points.append(ReviewPoint(f"Ton {label}.", "Séance clé faite au niveau prévu : c'est elle qui fait progresser."))
    if tags["long_solid"] and not tags["long_fade"]:
        points.append(ReviewPoint("Tes sorties longues.", "FC stable jusqu'au bout : tu tiens la durée."))
    if (
        len(points) < 2
        and data.planned
        and data.completed >= data.planned
        and data.skipped == 0
    ):
        points.append(ReviewPoint("Ta régularité.", "Tout le programme fait : c'est ce qui fait progresser, bien plus qu'une grosse séance."))
    return points


def _work(data: WeekInputs, tags: Counter, trail: bool) -> list[ReviewPoint]:
    points = []
    if tags["long_fade_terrain"] and not tags["long_fade"] and trail and data.race is not None:
        race = data.race
        points.append(ReviewPoint(
            "La fin des sorties longues en relief.",
            f"Tu ralentis quand le dénivelé s'accumule. Sur {race.name}{_race_details(race)}, "
            "c'est là que tout se joue : départ plus doux et de quoi manger dès 45 min.",
        ))
    if tags["long_fade"]:
        text = "Tu ralentis en deuxième moitié."
        race = data.race
        if race is not None and (trail or (race.distance_km or 0) >= LONG_RACE_KM):
            details = _race_details(race)
            text += (
                f" Sur {race.name}{details}, c'est là que tout se joue : "
                "départ plus doux et de quoi manger dès 45 min."
            )
        else:
            text += " Pars plus doucement et mange dès 45 min."
        points.append(ReviewPoint("La fin des sorties longues.", text))
    fast = [s for s in data.sessions if "easy_too_fast" in s.tags]
    easy = [s for s in data.sessions if s.type in EASY_TYPES and s.status == "completed"]
    if len(fast) >= 2 or (fast and len(fast) >= len(easy)):
        points.append(ReviewPoint(
            "Tes sorties faciles.",
            "Trop rapides : en ralentissant, tu progresserais autant et tu arriverais frais aux séances clés.",
        ))
    elif fast:
        points.append(ReviewPoint(
            "Une sortie facile.",
            f"{_WEEKDAYS[fast[0].day.weekday()].capitalize()}, un peu trop rapide ; les autres étaient bien tenues. Garde ce cap.",
        ))
    if tags["reps_fade"] or tags["reps_off"]:
        points.append(ReviewPoint(
            "Le rythme des fractionnés.",
            "Tu pars trop vite puis tu baisses : vise le bas de la fourchette sur les premières répétitions.",
        ))
    if tags["effect_too_soft"]:
        points.append(ReviewPoint(
            "L'engagement sur les répétitions.",
            "La montre juge tes fractionnés trop légers : engage-toi davantage, quitte à en faire une de moins.",
        ))
    durations = _duration_point(data)
    if durations is not None:
        points.append(durations)
    elif tags["cut_short"] >= 2:
        points.append(ReviewPoint(
            "La durée des sorties.",
            "Plusieurs sorties écourtées : si le temps manque, dis-le dans « Pas le temps de tout faire ? »."
            " Le coach retire une séance plutôt que de toutes les raccourcir.",
        ))
    missed = data.skipped or max(data.planned - data.completed, 0)
    if missed and data.completed:
        many = missed > 1
        points.append(ReviewPoint(
            "Les séances manquées.",
            f"{missed} séance{'s' if many else ''} non faite{'s' if many else ''}. Rien à rattraper : "
            "le programme repart au même niveau, sans charger la semaine suivante.",
        ))
    if tags["tired"]:
        points.append(ReviewPoint(
            "La fatigue.",
            "Des séances faciles trouvées dures : soigne ton sommeil et note ton ressenti chaque matin.",
        ))
    return points


# --- Ton corps ---------------------------------------------------------------


def _body(data: WeekInputs) -> str | None:
    parts = []
    if data.illness:
        parts.append("Tu as été malade cette semaine : reprends en douceur.")
    elif data.energy_ratings:
        energy = sum(data.energy_ratings) / len(data.energy_ratings)
        wellness = (
            sum(data.wellness_ratings) / len(data.wellness_ratings) if data.wellness_ratings else 5
        )
        if energy >= 4 and wellness >= 4:
            parts.append("Ressenti au top toute la semaine.")
        elif energy <= 2.5:
            parts.append("Énergie basse cette semaine : le sommeil et l'alimentation comptent autant que l'entraînement.")
        elif wellness <= 2.5:
            parts.append("Des gênes notées cette semaine : surveille-les, et dis-le si elles durent.")
        else:
            parts.append("Ressenti correct, sans signal d'alerte.")
    if data.recovery_trend == "slower":
        parts.append("Ton cœur redescend moins vite après l'effort : signe de fatigue à surveiller.")
    elif data.recovery_trend == "faster":
        parts.append("Ton cœur redescend plus vite après l'effort : tu récupères bien.")
    if parts and data.next_plan is not None and data.next_plan.week_type == "recovery":
        parts.append("La semaine allégée tombe bien.")
    return " ".join(parts) or None


# --- La semaine prochaine ----------------------------------------------------


def _next_title(data: WeekInputs) -> str:
    plan = data.next_plan
    if plan is None:
        return "La semaine prochaine"
    if plan.week_type == "recovery":
        return "Semaine allégée"
    if plan.phase == "taper":
        return "Affûtage"
    if data.plan is not None and data.plan.week_type == "recovery":
        return "On repart à la hausse"
    current = data.plan.target_minutes if data.plan else None
    if current and plan.target_minutes and plan.target_minutes >= current * 1.05:
        return "On monte d'un cran"
    return "Même niveau, on consolide"


# Hors programme : les jours de repos et les séances ajoutées par l'athlète
# (même règle que split_week_work).
NOT_PROGRAMME_TYPES = frozenset({"rest", "supplementary"})


def _programme(sessions: tuple[WeekSession, ...]) -> list[WeekSession]:
    return [s for s in sessions if s.type not in NOT_PROGRAMME_TYPES]


def _next_text(data: WeekInputs) -> str:
    if not data.next_sessions:
        return "Le programme de la semaine prochaine arrive dimanche soir."
    planned = _programme(data.next_sessions)
    total = sum(s.duration_minutes or 0 for s in planned)
    hours = f"environ {total // 60} h {total % 60:02d}" if total >= 60 else f"environ {total} min"
    demanding = [s for s in planned if s.type in DEMANDING_TYPES]
    if not demanding:
        kinds = ["de l'endurance"]
        if any(s.type in STRENGTH_TYPES for s in planned):
            kinds.append("du renforcement")
        if any(s.type == "long_endurance" for s in planned):
            kinds.append("une sortie longue")
        listed = kinds[0] if len(kinds) == 1 else ", ".join(kinds[:-1]) + " et " + kinds[-1]
        what = f"Pas de séance dure : {listed}."
    else:
        count = len(demanding)
        what = f"{count} séance{'s' if count > 1 else ''} clé{'s' if count > 1 else ''}, le reste en endurance."
    return f"{len(planned)} séance{'s' if len(planned) > 1 else ''}, {hours}. {what}"


def _next_sessions(data: WeekInputs, tags: Counter, trail: bool) -> list[NextWeekSession]:
    sessions = sorted(_programme(data.next_sessions), key=lambda s: s.day)
    last_long = max(
        (s.day for s in data.sessions if s.type == "long_endurance" and s.status == "completed"),
        default=None,
    )
    shown = []
    for session in sessions:
        text = _session_tip(session, tags, trail, last_long)
        if text is not None:
            shown.append(NextWeekSession(session.day, _DAYS[session.day.weekday()], text))
    return shown


def _session_tip(
    session: WeekSession,
    tags: Counter,
    trail: bool,
    last_long: date | None,
) -> str | None:
    duration = _duration(session.duration_minutes)
    if session.type == "long_endurance":
        tip = (
            "entraîne-toi à manger dès 45 min."
            if tags["long_fade"] or tags["long_fade_terrain"] or trail
            else "pars doucement pour finir aussi bien que tu as commencé."
        )
        return f"Sortie longue {duration} : {tip}"
    if session.type in DEMANDING_TYPES:
        tip = (
            "pars au bas de la fourchette sur les premières répétitions."
            if tags["reps_fade"] or tags["reps_off"]
            else SESSION_TIPS.get(session.type, "garde la régularité d'une répétition à l'autre.")
        )
        return f"{session.title} : {tip}"
    if session.type in STRENGTH_TYPES:
        tip = (
            "soigne les descentes en contrôle, utile pour le trail."
            if trail
            else "la qualité du mouvement avant la charge."
        )
        return f"Renforcement : {tip}"
    if last_long is not None and session.day == last_long + timedelta(days=1):
        return f"Endurance facile {duration} : vraiment tranquille, c'est le lendemain de la sortie longue."
    return None


SESSION_TIPS = {
    "aerobic_endurance": "allure régulière, tu dois pouvoir parler par phrases courtes. Si la FC monte trop, ralentis.",
    "threshold": "allure seuil tenue du premier au dernier bloc ; la première répétition ne doit pas être la plus rapide.",
    "uphill_threshold": "monte au seuil et redescends en trottinant : c'est la régularité des montées qui compte, pas la vitesse.",
    "vo2max": "des répétitions franches mais égales ; la récupération est faite pour récupérer, pas pour trottiner vite.",
    "speed_development": "vite et relâché, récupération complète : la vitesse se travaille frais.",
    "uphill_strength": "pousse fort dans chaque côte, appuis dynamiques ; redescends tranquillement.",
    "uphill_strength_endurance": "côtes à effort soutenu mais régulier ; redescends tranquillement.",
    "downhill_specificity": "pas courts et rapides, regard loin devant ; ne freine pas avec les talons.",
    "race_specific": "colle à l'allure de course, ni plus vite ni plus lent : c'est elle que tu répètes.",
}
EASY_TYPES = frozenset({"aerobic_easy", "recovery", "long_endurance"})
RUN_TYPES = EASY_TYPES | {"return_to_running"}
CUT_SHORT_SHARE = 0.75
TOO_LONG_SHARE = 1.15
TOO_LONG_MINUTES = 10
_WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")


def _cut_short(data: WeekInputs) -> list[WeekSession]:
    return [
        s for s in data.sessions
        if s.type in RUN_TYPES and s.status == "completed" and s.done_minutes
        and (s.duration_minutes or 0) >= 20 and s.done_minutes < s.duration_minutes * CUT_SHORT_SHARE
    ]


def _too_long(data: WeekInputs) -> list[WeekSession]:
    return [
        s for s in data.sessions
        if s.type in RUN_TYPES and s.status == "completed" and s.done_minutes and s.duration_minutes
        and s.done_minutes > s.duration_minutes * TOO_LONG_SHARE
        and s.done_minutes - s.duration_minutes >= TOO_LONG_MINUTES
    ]


def _duration_point(data: WeekInputs) -> ReviewPoint | None:
    """Sorties écourtées ou allongées, dites avec leurs vraies durées."""

    short, long = _cut_short(data), _too_long(data)
    if not short and not long:
        return None
    facts = [
        f"{_WEEKDAYS[s.day.weekday()]}, {_duration(round(s.done_minutes))} sur {_duration(s.duration_minutes)} prévues"
        for s in sorted(short + long, key=lambda s: s.day)
    ]
    text = _sentence(" ; ".join(facts)) + "."
    if short:
        text += " Si le temps manque, dis-le dans « Pas le temps de tout faire ? » : le coach retire une séance plutôt que de toutes les raccourcir."
    if long:
        if data.plan is not None and data.plan.week_type == "recovery":
            text += " En semaine allégée, garde la durée prévue même si tu te sens bien : c'est là que tu récupères."
        elif any(s.type == "long_endurance" for s in long):
            text += " La sortie longue progresse d'elle-même chaque semaine de charge : inutile de l'allonger."
        else:
            text += " Le temps en plus s'ajoute à la fatigue : garde de la fraîcheur pour les séances clés."
    return ReviewPoint("La durée des sorties.", text)


def _sentence(text: str) -> str:
    return text[:1].upper() + text[1:]


# --- Outils ------------------------------------------------------------------


def _trail_race(race: NextRace | None) -> bool:
    return (
        race is not None
        and bool(race.distance_km)
        and (race.elevation_gain_m or 0) / race.distance_km >= TRAIL_ELEVATION_PER_KM
    )


def _race_details(race: NextRace) -> str:
    parts = []
    if race.distance_km:
        parts.append(f"{round(race.distance_km)} km")
    if race.elevation_gain_m:
        parts.append(f"{round(race.elevation_gain_m):,} m D+".replace(",", "\u202f"))
    return f" ({', '.join(parts)})" if parts else ""


def _duration(minutes: int | None) -> str:
    if not minutes:
        return ""
    if minutes < 60:
        return f"{minutes} min"
    return f"{minutes // 60} h {minutes % 60:02d}" if minutes % 60 else f"{minutes // 60} h"
