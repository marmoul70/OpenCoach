"""Ce que la séance dit de toi : « Ta forme » et « Face à ta course » (règles pures).

Un vrai débrief ne relit pas les chiffres : il les compare à ce que tu faisais
avant (ta forme) et à ce que ta course va te demander (l'écart à combler).
Un chiffre n'apparaît que s'il compare quelque chose. Aucun modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median

from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    estimate_race_duration_minutes,
    peak_long_run_minutes,
    peak_week_start,
)

# Ta forme
DRIFT_POINTS = 2.0
LOW_DRIFT_PERCENT = 5
MARKED_DRIFT_PERCENT = 10
MIN_USUAL_OUTINGS = 3
EFFICIENCY_PERCENT = 3
REPETITION_PERCENT = 1
# Face à ta course
RACE_HORIZON_DAYS = 120
LONG_RACE_MINUTES = 150
TRAIL_METERS_PER_KM = 20
FLAT_SHARE = 0.4
# Écart au pic idéal à partir duquel on explique que le délai est court.
SHORT_PEAK_MINUTES = 15
GUT_START_CARBS = 50
GUT_STEP_CARBS = 8
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)
_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")


@dataclass(frozen=True, slots=True)
class PlannedPeak:
    """Sortie longue la plus longue prévue par le programme avant la course."""

    minutes: int
    week_start: date


@dataclass(frozen=True, slots=True)
class RaceDemand:
    """La prochaine course et ce qu'elle va demander."""

    name: str
    day: date
    distance_km: float | None = None
    elevation_gain_m: float | None = None
    # Temps visé par l'athlète.
    minutes: float | None = None
    # Durée estimée d'après l'historique (sans temps visé).
    expected_minutes: float | None = None
    primary: bool = True
    # Pic de sortie longue lu dans le programme (None : inconnu, on ne l'annonce pas).
    planned_peak: PlannedPeak | None = None

    @property
    def climb_per_km(self) -> float | None:
        if not self.distance_km or self.elevation_gain_m is None:
            return None
        return self.elevation_gain_m / self.distance_km

    @property
    def goal(self) -> RaceReadinessGoal | None:
        """La course vue par le moteur : mêmes règles que le programme."""

        if not self.distance_km or self.distance_km <= 0:
            return None
        return RaceReadinessGoal(
            race_id=self.name,
            name=self.name,
            race_date=self.day,
            distance_km=self.distance_km,
            elevation_gain_m=self.elevation_gain_m,
            target_time_minutes=self.minutes,
            primary=self.primary,
            expected_minutes=self.expected_minutes,
        )

    @property
    def duration(self) -> float | None:
        goal = self.goal
        if goal is not None:
            return estimate_race_duration_minutes(goal)
        return self.minutes or self.expected_minutes


@dataclass(frozen=True, slots=True)
class FormFacts:
    session_type: str
    minutes: float
    average_heart_rate: float | None = None
    drift_percent: float | None = None
    usual_drift_percent: float | None = None
    usual_drift_count: int = 0
    # Allure à FC égale face aux sorties comparables : s/km, négatif = plus vite.
    pace_change_seconds: float | None = None
    efficiency_change: float | None = None
    comparable_count: int = 0
    repetition_change: float | None = None
    hot: bool = False
    hilly: bool = False
    felt_hard: bool = False


@dataclass(frozen=True, slots=True)
class Reading:
    # Sujet : « drift », « efficiency », « reps », « race » ou « trend ».
    about: str
    text: str
    tag: str | None = None


def form_reading(facts: FormFacts) -> Reading | None:
    """Ce que la séance dit de ta forme, comparée à tes séances d'avant."""

    if facts.session_type == "long_endurance" or facts.minutes >= 90:
        reading = _drift_reading(facts)
        if reading is not None:
            return reading
    if facts.pace_change_seconds is not None and facts.efficiency_change is not None:
        return _efficiency_reading(facts)
    if facts.repetition_change is not None:
        change = facts.repetition_change
        if change >= REPETITION_PERCENT:
            return Reading('reps', 
                f"Répétitions {_percent(change)} plus rapides qu'à ta dernière séance au même format : "
                "le travail des dernières semaines paie.",
                "reps_progress",
            )
        if change <= -REPETITION_PERCENT:
            return Reading('reps', 
                f"Répétitions {_percent(-change)} moins rapides qu'à ta dernière séance au même format : "
                "une séance ne fait pas une tendance, regarde surtout ton sommeil et ta fatigue.",
            )
        return Reading('reps', "Répétitions au même niveau qu'à ta dernière séance au même format : c'est solide.")
    return None


def _drift_reading(facts: FormFacts) -> Reading | None:
    drift = facts.drift_percent
    if drift is None:
        return None
    heart = f"À {round(facts.average_heart_rate)} bpm de moyenne, ton" if facts.average_heart_rate else "Ton"
    span = _duration(facts.minutes)
    usual = facts.usual_drift_percent
    if usual is not None and facts.usual_drift_count >= MIN_USUAL_OUTINGS and not facts.hot:
        numbers = f"{_percent(drift)} contre {_percent(usual)} d'habitude"
        delta = drift - usual
        if delta <= -DRIFT_POINTS:
            return Reading('drift', 
                f"{heart} cœur a moins dérivé que d'habitude sur {span} ({numbers}) : "
                "ton endurance de fond progresse.",
                "endurance_progress",
            )
        if delta < DRIFT_POINTS:
            return Reading('drift', 
                f"{heart} cœur a dérivé comme d'habitude sur {span} ({numbers}) : ton fond est stable, "
                "c'est la base pour allonger.",
                "long_solid",
            )
        return Reading('drift', f"{heart} cœur a plus dérivé que d'habitude sur {span} ({numbers}) : {_drift_cause(facts)}", "long_fade")
    if drift < LOW_DRIFT_PERCENT:
        return Reading('drift', f"{heart} cœur est resté stable jusqu'au bout ({_percent(drift)} de dérive) : tu tiens bien la durée.", "long_solid")
    if drift >= MARKED_DRIFT_PERCENT:
        return Reading('drift', f"{heart} cœur a nettement dérivé en deuxième moitié ({_percent(drift)}) : {_drift_cause(facts)}", "long_fade")
    return None


def _drift_cause(facts: FormFacts) -> str:
    if facts.hot:
        return "la chaleur en est la première cause, rien d'inquiétant sur ton niveau."
    if facts.hilly:
        return "le relief y est pour beaucoup ; garde un départ prudent dans les montées."
    if facts.felt_hard:
        return "avec un ressenti dur, c'est plutôt de la fatigue. Soigne ton sommeil cette semaine."
    return "souvent un ravitaillement trop léger ou de la fatigue. Mange et bois dès la première heure."


def _efficiency_reading(facts: FormFacts) -> Reading:
    seconds = abs(round(facts.pace_change_seconds))
    count = facts.comparable_count
    base = f"tes {count} sorties comparables des trois derniers mois"
    if facts.efficiency_change >= EFFICIENCY_PERCENT and seconds:
        return Reading('efficiency', 
            f"À FC égale, tu cours {seconds} s/km plus vite que sur {base} : ton endurance de base progresse.",
            "endurance_progress",
        )
    if facts.efficiency_change <= -EFFICIENCY_PERCENT and seconds:
        return Reading('efficiency', 
            f"À FC égale, tu cours {seconds} s/km moins vite que sur {base}. Sur une sortie, rien d'inquiétant "
            "(sommeil, chaleur, fatigue) ; à surveiller si ça se répète.",
            "efficiency_down",
        )
    return Reading('efficiency', f"À FC égale, tu cours à ton allure habituelle, comme sur {base} : niveau stable.")


def race_reading(
    race: RaceDemand | None,
    *,
    today: date,
    minutes: float,
    longest_minutes: float | None,
    climb_per_km: float | None = None,
    next_long_day: date | None = None,
    next_long_minutes: int | None = None,
    fueled_long_runs: int = 0,
    long_session: bool = True,
) -> Reading | None:
    """L'écart entre ce que tu fais et ce que ta course va te demander."""

    if race is None:
        return None
    days = (race.day - today).days
    race_minutes = race.duration
    if days <= 0 or days > RACE_HORIZON_DAYS or race_minutes is None or race_minutes < LONG_RACE_MINUTES:
        return None
    if not long_session:
        return None
    longest = max(longest_minutes or 0, minutes)
    goal = race.goal
    if goal is None:
        return None
    # Le pic annoncé est celui que le programme a vraiment prévu : il ne
    # promet que ce qui est atteignable. Sans lui, aucune durée n'est annoncée.
    planned = race.planned_peak
    peak_week = planned.week_start if planned is not None else peak_week_start(goal)
    built = today >= peak_week + timedelta(days=7)
    sentences: list[str] = []
    label = f"{race.name}{_race_details(race)}, J-{days}"
    if built:
        sentences.append(
            f"{race.name} est dans {days} jours : la plus grosse sortie est derrière toi, "
            "le travail est fait. Maintenant, on arrive frais."
        )
    elif planned is not None and longest >= planned.minutes - 10:
        sentences.append(
            f"Pour {label}, ta plus longue sortie ({_duration(longest)}) est déjà au niveau prévu "
            f"({_duration(planned.minutes)}) : d'ici la course, on la répète plutôt qu'on ne l'allonge."
        )
    else:
        if planned is not None:
            sentence = (
                f"Pour {label} : le programme monte ta sortie longue jusqu'à {_duration(planned.minutes)}, "
                f"la semaine du {peak_week.day} {_MONTHS[peak_week.month - 1]} ; la plus longue de tes six "
                f"dernières semaines fait {_duration(longest)}."
            )
        else:
            sentence = f"Pour {label} : la plus longue de tes six dernières semaines fait {_duration(longest)}."
        if next_long_day is not None and next_long_minutes and next_long_day > today:
            sentence += f" Prochaine étape, {_DAYS[next_long_day.weekday()]} : {_duration(next_long_minutes)}."
        sentences.append(sentence)
        ideal = int(peak_long_run_minutes(goal))
        if planned is not None and planned.minutes <= ideal - SHORT_PEAK_MINUTES:
            # Le programme plafonne la progression : il le dit, avec la conséquence.
            sentences.append(
                f"C'est moins que l'idéal pour cette course ({_duration(ideal)}) : le délai ne permet pas "
                "d'allonger plus vite sans risque de blessure, alors le jour J, pars plus doucement que prévu."
            )
    race_climb = race.climb_per_km
    if (
        not built
        and race_climb is not None
        and race_climb >= TRAIL_METERS_PER_KM
        and climb_per_km is not None
        and climb_per_km < race_climb * FLAT_SHARE
    ):
        sentences.append(
            f"Aujourd'hui c'était presque plat ({round(climb_per_km)} m de D+ par km, la course en demande "
            f"{round(race_climb)}) : garde du dénivelé pour les prochaines sorties longues."
        )
    if minutes >= 90:
        race_carbs = 80 if race_minutes >= 240 else 70
        today_carbs = min(race_carbs, GUT_START_CARBS + GUT_STEP_CARBS * fueled_long_runs)
        today_carbs = int(round(today_carbs / 5) * 5)
        if today_carbs >= race_carbs:
            sentences.append(
                f"Côté estomac, tu peux viser le rythme de la course : {race_carbs} g de glucides par heure "
                "dès 45 min, sur chaque sortie longue, avec les produits du jour J."
            )
        else:
            sentences.append(
                f"Entraîne ton estomac : sur la prochaine sortie longue, mange dès 45 min, {today_carbs} g de "
                f"glucides par heure (objectif course : {race_carbs} g/h)."
            )
    return Reading('race', " ".join(sentences[:4]), "race_gap")


def _race_details(race: RaceDemand) -> str:
    parts = []
    if race.distance_km:
        parts.append(f"{round(race.distance_km)} km")
    if race.elevation_gain_m:
        parts.append(f"{round(race.elevation_gain_m):,} m D+".replace(",", "\u202f"))
    if race.minutes:
        parts.append(f"{_duration(race.minutes)} visées")
    elif race.expected_minutes:
        parts.append(f"environ {_duration(race.expected_minutes)} d'après tes sorties")
    return f" ({', '.join(parts)})" if parts else ""


def _percent(value: float) -> str:
    return f"{abs(value):.0f} %" if abs(value) >= 10 else f"{abs(value):.1f} %".replace(".", ",").replace(",0 %", " %")


def _duration(minutes: float) -> str:
    total = int(round(minutes))
    if total < 60:
        return f"{total} min"
    hours, rest = divmod(total, 60)
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


# --- Sur quatre semaines (bilan de la semaine) ------------------------------

TREND_WEEKS = 4
RISE_SHARE = 0.3


@dataclass(frozen=True, slots=True)
class WeekVolume:
    week_start: date
    minutes: float
    longest_minutes: float
    recovery: bool = False


def trend_reading(weeks: list[WeekVolume]) -> Reading | None:
    """Les quatre dernières semaines de course à pied, la plus ancienne d'abord."""

    weeks = weeks[-TREND_WEEKS:]
    if len(weeks) < 3 or sum(1 for week in weeks if week.minutes > 0) < 3:
        return None
    volumes = " → ".join(_duration(week.minutes) if week.minutes else "0" for week in weeks)
    sentences = [f"Temps de course, semaine après semaine : {volumes}."]
    last, before = weeks[-1], weeks[:-1]
    usual = median(week.minutes for week in before)
    longest_before = max(week.longest_minutes for week in before)
    if last.recovery and last.minutes < usual:
        sentences.append("La baisse de cette semaine est voulue : c'est la semaine allégée qui fait assimiler le travail d'avant.")
    elif usual and last.minutes > usual * (1 + RISE_SHARE):
        sentences.append("Ça monte nettement : c'est le moment de soigner le sommeil et de garder les sorties faciles vraiment faciles.")
    elif usual and last.minutes < usual * (1 - RISE_SHARE):
        sentences.append("Le volume a baissé sans que ce soit prévu : une semaine ne change rien, deux d'affilée commencent à compter.")
    else:
        sentences.append("Le volume est stable : c'est cette régularité qui construit le fond.")
    first_long = max(week.longest_minutes for week in weeks[:2])
    top_long = max(week.longest_minutes for week in weeks[-2:])
    if top_long >= first_long + 10 and first_long:
        sentences.append(f"Ta plus longue sortie est passée de {_duration(first_long)} à {_duration(top_long)}.")
    elif last.longest_minutes and last.longest_minutes + 15 < longest_before and not last.recovery:
        sentences.append(f"Ta plus longue sortie de la semaine ({_duration(last.longest_minutes)}) est en retrait des précédentes.")
    return Reading('trend', " ".join(sentences), "trend")
