"""Se préparer à l'horaire d'une course : nuit, départ matinal, heures chaudes (règles pures, sans IA).

Une course de nuit ne se découvre pas le jour J : régler sa frontale, lire le terrain à sa lumière,
manger à l'heure du départ et rester vigilant après minuit s'apprennent sur deux ou trois sorties
longues faites en partie de nuit, dans les deux mois d'avant. Même idée pour un départ très tôt
(petit-déjeuner de course pris trois heures avant) et pour une course d'été aux heures chaudes.

Rien n'est appliqué au programme : ce sont des conseils que l'athlète suit ou non.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from opencoach.planning.race_acclimatization import Acclimatization
from opencoach.planning.race_gear import sun_times

# Conseils montrés dès 10 semaines ; essais de J-56 à J-10, ensuite on ne fait que se reposer.
SHOW_FROM_DAYS = 70
TRY_FROM_DAYS = 56
TRY_UNTIL_DAYS = 10
# Course « de nuit » à partir de 45 min dans le noir.
DARK_MIN_MINUTES = 45
EARLY_START = time(7, 30)
MIDDAY_FROM = time(11, 0)
MIDDAY_UNTIL = time(15, 0)
SUMMER_MONTHS = range(5, 10)
LONG_RUNS_SHOWN = 3

_WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)


@dataclass(frozen=True, slots=True)
class LongRun:
    day: date
    minutes: int


def _day(value: date) -> str:
    return f"{value.day} {_MONTHS[value.month - 1]}"


def _clock(value: datetime | time) -> str:
    return f"{value.hour} h {value.minute:02d}"


def _length(minutes: int) -> str:
    hours, rest = divmod(max(minutes, 0), 60)
    if not hours:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


def dark_minutes(race_date: date, start_time: time, duration_minutes: int) -> int:
    """Minutes de course entre le coucher et le lever du soleil (tables approchées de la France)."""

    start = datetime.combine(race_date, start_time)
    end = start + timedelta(minutes=max(duration_minutes, 0))
    total = 0.0
    for offset in (-1, 0, 1):
        evening = race_date + timedelta(days=offset)
        night_start = datetime.combine(evening, sun_times(evening)[1])
        morning = evening + timedelta(days=1)
        night_end = datetime.combine(morning, sun_times(morning)[0])
        overlap = (min(end, night_end) - max(start, night_start)).total_seconds()
        total += max(overlap, 0.0)
    return round(total / 60)


def try_window(race_date: date) -> tuple[date, date]:
    """Premier et dernier jour où un essai a du sens."""

    return race_date - timedelta(days=TRY_FROM_DAYS), race_date - timedelta(days=TRY_UNTIL_DAYS)


def is_night_race(race_date: date, start_time: time | None, duration_minutes: int) -> bool:
    return start_time is not None and dark_minutes(race_date, start_time, duration_minutes) >= DARK_MIN_MINUTES


def night_session_note(
    *,
    race_name: str,
    race_date: date,
    start_time: time | None,
    duration_minutes: int,
    session_date: date,
) -> tuple[str, str] | None:
    """Consigne d'une sortie longue qui tombe dans la fenêtre d'essai d'une course de nuit."""

    first, last = try_window(race_date)
    if not first <= session_date <= last or not is_night_race(race_date, start_time, duration_minutes):
        return None
    return (
        "Un essai de nuit",
        f"{race_name} part à {_clock(start_time)} : si tu peux, fais cette sortie en partie de nuit, "
        "à la frontale, après ton repas habituel d'avant-course.",
    )


def _status(days_until: int) -> str:
    if days_until > TRY_FROM_DAYS:
        return "upcoming"
    if days_until >= TRY_UNTIL_DAYS:
        return "active"
    return "late"


def _timing(status: str, first: date, last: date) -> str:
    if status == "upcoming":
        return f"Essais à faire du {_day(first)} au {_day(last)}."
    if status == "active":
        return f"C'est le moment des essais, jusqu'au {_day(last)}."
    return "Plus d'essai à faire : place au repos."


def _long_runs_line(long_runs: list[LongRun], what: str, generic: str) -> str:
    if not long_runs:
        return generic
    chosen = sorted(long_runs, key=lambda run: run.day)[:LONG_RUNS_SHOWN]
    names = ", ".join(f"{_WEEKDAYS[run.day.weekday()]} {_day(run.day)} ({_length(run.minutes)})" for run in chosen)
    return f"{what} Tes prochaines sorties longues s'y prêtent : {names}."


def _night(
    *,
    race_date: date,
    start_time: time,
    duration_minutes: int,
    dark: int,
    status: str,
    first: date,
    last: date,
    long_runs: list[LongRun],
    trail: bool,
) -> Acclimatization:
    start = datetime.combine(race_date, start_time)
    end = start + timedelta(minutes=duration_minutes)
    evening = start_time >= time(15, 0)
    if dark >= duration_minutes - 15:
        situation = f"Départ à {_clock(start)}, arrivée vers {_clock(end)} : toute ta course se fait de nuit."
    else:
        situation = f"Départ à {_clock(start)} : environ {_length(dark)} de ta course se font de nuit."
    after_midnight = end.date() > race_date or end.time() < start_time

    if status == "late":
        lines = [
            "Garde tes heures de sommeil habituelles cette semaine : ne décale pas ton rythme.",
            "Le jour même : dors un peu plus le matin si tu peux, sieste de 20 à 90 min l'après-midi, "
            "repas habituel 3 à 4 h avant le départ."
            if evening
            else "La veille : couche-toi tôt, et prends ton petit-déjeuner de course 3 h avant le départ.",
            "Frontale chargée la veille, batterie ou piles de secours dans le sac, lampe réglée avant le départ.",
            "Il fait plus froid la nuit : une couche de plus dans le sac, même si le départ paraît doux.",
        ]
    else:
        lines = [
            _long_runs_line(
                long_runs,
                "Fais 2 ou 3 sorties longues en partie de nuit, à la frontale, sur des chemins proches de ceux de la course.",
                "Fais 2 ou 3 de tes sorties longues en partie de nuit, à la frontale, sur des chemins proches de ceux "
                "de la course.",
            ),
            "Une fois au moins, pars à l'heure de la course après ton repas d'avant-course habituel : "
            "tu verras comment ton ventre et tes jambes réagissent."
            if evening
            else "Une fois au moins, lève-toi à l'heure du jour J et pars après ton petit-déjeuner de course.",
            "Règle ta frontale sur le terrain : quel mode, combien de temps elle tient (toute la partie de nuit plus "
            "une heure), et des piles ou une batterie de secours.",
            "De nuit, l'allure paraît plus rapide qu'elle ne l'est et le sol se lit mal : en descente, raccourcis la foulée."
            if trail
            else "De nuit, l'allure paraît plus rapide qu'elle ne l'est : règle-toi au souffle, pas à l'impression.",
        ]
        if after_midnight:
            lines.append(
                "Après minuit, la vigilance baisse : mange régulièrement et garde la caféine pour la seconde moitié."
            )
    return Acclimatization(
        kind="night",
        level="night",
        title="Courir de nuit",
        summary=f"{situation} {_timing(status, first, last)}",
        status=status,
        start_on=first,
        stop_on=last,
        lines=tuple(lines),
    )


def race_timing_advice(
    *,
    race_date: date,
    start_time: time | None,
    duration_minutes: int,
    today: date,
    long_runs: list[LongRun] | None = None,
    trail: bool = False,
) -> Acclimatization | None:
    """Conseils liés à l'heure de départ, ou None (heure inconnue, course trop loin ou passée)."""

    days_until = (race_date - today).days
    if start_time is None or not 0 <= days_until <= SHOW_FROM_DAYS:
        return None
    first, last = try_window(race_date)
    status = _status(days_until)
    runs = [run for run in (long_runs or []) if max(today, first) <= run.day <= last]
    dark = dark_minutes(race_date, start_time, duration_minutes)
    if dark >= DARK_MIN_MINUTES:
        return _night(
            race_date=race_date, start_time=start_time, duration_minutes=duration_minutes, dark=dark,
            status=status, first=first, last=last, long_runs=runs, trail=trail,
        )

    if start_time < EARLY_START:
        if status == "late":
            lines = (
                "Couche-toi un peu plus tôt les jours d'avant plutôt que de raccourcir ta nuit d'un coup.",
                "Le matin, petit-déjeuner de course 3 h avant le départ, déjà essayé à l'entraînement.",
            )
        else:
            lines = (
                _long_runs_line(
                    runs,
                    "Fais une ou deux sorties longues tôt le matin, après ton petit-déjeuner de course pris 3 h avant.",
                    "Fais une ou deux de tes sorties longues tôt le matin, après ton petit-déjeuner de course pris 3 h avant.",
                ),
                "Tu sauras ce que ton ventre supporte à cette heure-là, et à quelle allure tes jambes se réveillent.",
                "La semaine d'avant, couche-toi un peu plus tôt plutôt que de raccourcir ta dernière nuit.",
            )
        return Acclimatization(
            kind="early",
            level="early",
            title="Départ matinal",
            summary=f"Départ à {_clock(start_time)}. {_timing(status, first, last)}",
            status=status,
            start_on=first,
            stop_on=last,
            lines=lines,
        )

    if MIDDAY_FROM <= start_time <= MIDDAY_UNTIL and race_date.month in SUMMER_MONTHS and duration_minutes >= 60:
        if status == "late":
            lines = (
                "Pars plus doucement que prévu : aux heures chaudes, le cœur monte plus vite à allure égale.",
                "Repas habituel 3 à 4 h avant le départ, puis de quoi boire et grignoter jusqu'au départ.",
            )
        else:
            lines = (
                _long_runs_line(
                    runs,
                    "Fais une ou deux sorties longues à l'heure de la course, en partant plus doucement que d'habitude.",
                    "Fais une ou deux de tes sorties longues à l'heure de la course, en partant plus doucement que d'habitude.",
                ),
                "Essaie ton repas d'avant-course à la même heure : une course en début d'après-midi change le déjeuner.",
                "Le dernier mois, la carte « S'habituer à la chaleur » apparaît si la course s'annonce chaude.",
            )
        return Acclimatization(
            kind="midday",
            level="midday",
            title="Courir aux heures chaudes",
            summary=f"Départ à {_clock(start_time)}, au plus chaud de la journée. {_timing(status, first, last)}",
            status=status,
            start_on=first,
            stop_on=last,
            lines=lines,
        )
    return None
