"""Tests de terrain proposés au bon moment (jamais posés sans l'athlète).

Un test de VMA ou de seuil toutes les 8 semaines au moins, pendant une semaine
allégée déjà planifiée : la fatigue y est basse, le résultat est fiable et la
séance dure de la semaine n'est pas perdue.

Au démarrage (programme commencé depuis moins de 6 semaines, VMA jamais testée),
le coach ne connaît pas l'athlète : après deux sorties de préparation, il propose
le demi-Cooper sans attendre une semaine allégée, puis le test de seuil au moins
10 jours plus tard. Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.coaching.field_tests import HALF_COOPER, THRESHOLD_30, field_test

# Au moins 8 semaines entre deux tests du même genre.
TEST_EVERY_DAYS = 56
# Pas de test dans les 10 jours avant une course, ni dans les 3 jours après.
RACE_BEFORE_DAYS = 10
RACE_AFTER_DAYS = 3
LIGHT_WEEK_TYPES = {"recovery"}
# Démarrage : deux sorties de préparation, puis le demi-Cooper ; le seuil
# 10 jours après au moins, tant que le programme est jeune.
STARTING_VMA_DAYS = 42
STARTING_THRESHOLD_DAYS = 84
PREPARATION_RUNS = 2
THRESHOLD_AFTER_VMA_DAYS = 10
NO_TEST_PHASES = {"taper", "race", "return_to_training"}


@dataclass(frozen=True, slots=True)
class PlannedDay:
    day: date
    # Classes de `coaching/session_load.py` des séances prévues ce jour-là.
    loads: tuple[str, ...] = ()
    # Séance facile qu'un test pourrait remplacer (identifiant).
    easy_session_id: str | None = None
    blocked: bool = False
    done: bool = False


@dataclass(frozen=True, slots=True)
class PlannedWeek:
    week_start: date
    week_type: str | None
    phase: str
    days: tuple[PlannedDay, ...]


@dataclass(frozen=True, slots=True)
class StartingState:
    """Début du programme et sorties à pied faites depuis (doublons écartés)."""

    programme_start: date
    runs_since_start: int


@dataclass(frozen=True, slots=True)
class GoalTest:
    """Test de fin de bloc d'un objectif sans course (« Gagner en vitesse »)."""

    # Début du bloc : un demi-Cooper fait depuis suffit.
    block_start: date
    # À partir de ce jour (les deux dernières semaines du bloc).
    window_start: date
    goal_label: str


@dataclass(frozen=True, slots=True)
class TestSuggestion:
    test: str
    title: str
    # Aucun jour tant que les sorties de préparation ne sont pas faites.
    day: date | None
    replaces_session_id: str | None
    why: str
    last_tested: date | None
    runs_done: int | None = None
    runs_needed: int | None = None


def _due(last: date | None, today: date) -> bool:
    return last is None or (today - last).days >= TEST_EVERY_DAYS


def _near_race(day: date, races: tuple[date, ...]) -> bool:
    return any(-RACE_AFTER_DAYS <= (race - day).days <= RACE_BEFORE_DAYS for race in races)


_HEAVY = {"quality", "long", "test"}


def _choose_day(
    week: PlannedWeek, today: date, races: tuple[date, ...], heavy_days: frozenset[date], not_before: date | None = None,
) -> PlannedDay | None:
    def heavy(day: date) -> bool:
        return day in heavy_days

    free, easy = [], []
    for item in week.days:
        if item.day <= today or item.blocked or item.done or _near_race(item.day, races):
            continue
        if not_before is not None and item.day < not_before:
            continue
        # Ni la veille ni le lendemain d'une séance dure ou d'une sortie longue.
        if heavy(item.day - timedelta(days=1)) or heavy(item.day + timedelta(days=1)):
            continue
        if not item.loads or set(item.loads) <= {"rest"}:
            free.append(item)
        elif item.easy_session_id and set(item.loads) <= {"easy", "rest"}:
            easy.append(item)
    # Un footing remplacé d'abord : la semaine garde son volume sans séance en plus.
    return (easy or free or [None])[0]


def suggest_test(
    *,
    today: date,
    weeks: tuple[PlannedWeek, ...],
    last_vma_test: date | None,
    last_threshold_test: date | None,
    race_dates: tuple[date, ...] = (),
    heavy_days: frozenset[date] = frozenset(),
    starting: StartingState | None = None,
    goal_test: GoalTest | None = None,
) -> TestSuggestion | None:
    """Le test à proposer cette semaine ou la suivante, ou None."""

    # Jours durs de toutes les semaines, plus ceux donnés hors de la période
    # (la sortie longue du dimanche d'avant compte pour le lundi).
    heavy_days = heavy_days | {item.day for week in weeks for item in week.days if _HEAVY & set(item.loads)}
    if starting is not None:
        first = _starting_test(
            today=today, weeks=weeks, starting=starting, last_vma_test=last_vma_test,
            last_threshold_test=last_threshold_test, race_dates=race_dates, heavy_days=heavy_days,
        )
        if first is not None:
            return first

    if goal_test is not None:
        closing = _goal_test(
            today=today, weeks=weeks, goal_test=goal_test, last_vma_test=last_vma_test,
            last_threshold_test=last_threshold_test, race_dates=race_dates, heavy_days=heavy_days,
        )
        if closing is not None:
            return closing

    vma_due = _due(last_vma_test, today)
    threshold_due = _due(last_threshold_test, today)
    if not (vma_due or threshold_due):
        return None
    # La VMA d'abord : c'est elle qui cale les allures du programme.
    if vma_due and (not threshold_due or (last_vma_test or date.min) <= (last_threshold_test or date.min)):
        key, last = HALF_COOPER, last_vma_test
    else:
        key, last = THRESHOLD_30, last_threshold_test

    # Deux tests, quels qu'ils soient, toujours à 10 jours d'écart au moins
    # (un seuil trois jours après un demi-Cooper ne serait pas fiable).
    tests = [item for item in (last_vma_test, last_threshold_test) if item is not None]
    spacing = max(tests) + timedelta(days=THRESHOLD_AFTER_VMA_DAYS) if tests else None
    for week in sorted(weeks, key=lambda item: item.week_start):
        if week.week_type not in LIGHT_WEEK_TYPES or week.phase in NO_TEST_PHASES:
            continue
        chosen = _choose_day(week, today, race_dates, heavy_days, spacing)
        if chosen is None:
            continue
        test = field_test(key)
        what = "ta VMA" if key == HALF_COOPER else "ton seuil"
        since = (
            f"Ton dernier test date de {((today - last).days) // 7} semaines."
            if last is not None
            else ("Tu n’as jamais mesuré " + what + " sur le terrain.")
        )
        return TestSuggestion(
            test=key,
            title=test.title,
            day=chosen.day,
            replaces_session_id=chosen.easy_session_id,
            why=f"{since} Semaine allégée : tu es frais, la mesure sera fiable et tes allures suivront ta vraie forme.",
            last_tested=last,
        )
    return None


def _starting_test(
    *,
    today: date,
    weeks: tuple[PlannedWeek, ...],
    starting: StartingState,
    last_vma_test: date | None,
    last_threshold_test: date | None,
    race_dates: tuple[date, ...],
    heavy_days: frozenset[date],
) -> TestSuggestion | None:
    """Tests du démarrage : demi-Cooper après deux sorties, puis le seuil."""

    age = (today - starting.programme_start).days
    if last_vma_test is None and age < STARTING_VMA_DAYS:
        key, not_before = HALF_COOPER, None
        why = (
            "Tu démarres : en 6 minutes, ce test donne ta VMA et ta FC max. "
            "Le coach y cale toutes tes allures et tes zones."
        )
        if starting.runs_since_start < PREPARATION_RUNS:
            return TestSuggestion(
                test=key, title=field_test(key).title, day=None, replaces_session_id=None,
                why=(
                    f"Fais d’abord {PREPARATION_RUNS} sorties tranquilles pour te mettre en jambes : "
                    "je te proposerai ensuite ce test de 6 minutes, qui donne ta VMA et ta FC max."
                ),
                last_tested=None, runs_done=starting.runs_since_start, runs_needed=PREPARATION_RUNS,
            )
    elif last_vma_test is not None and last_threshold_test is None and age < STARTING_THRESHOLD_DAYS:
        key, not_before = THRESHOLD_30, last_vma_test + timedelta(days=THRESHOLD_AFTER_VMA_DAYS)
        why = (
            "Ta VMA est mesurée. Ce test de 30 minutes donne ton seuil, sa FC et son allure : "
            "le coach en déduit ton seuil 1 et recale tes zones."
        )
    else:
        return None
    for week in sorted(weeks, key=lambda item: item.week_start):
        if week.phase in NO_TEST_PHASES:
            continue
        chosen = _choose_day(week, today, race_dates, heavy_days, not_before)
        if chosen is not None:
            return TestSuggestion(
                test=key, title=field_test(key).title, day=chosen.day,
                replaces_session_id=chosen.easy_session_id, why=why, last_tested=None,
            )
    if key == HALF_COOPER:
        # Sorties faites mais aucun jour possible (fin de semaine, semaine suivante
        # pas encore prête) : la carte reste, au lieu de disparaître sans rien dire.
        return TestSuggestion(
            test=key, title=field_test(key).title, day=None, replaces_session_id=None,
            why=(
                "Plus de jour adapté cette semaine : je te le place dans ta semaine prochaine, "
                "prête dimanche soir. En 6 minutes, il donne ta VMA et ta FC max."
            ),
            last_tested=None, runs_done=starting.runs_since_start, runs_needed=PREPARATION_RUNS,
        )
    return None


def _goal_test(
    *,
    today: date,
    weeks: tuple[PlannedWeek, ...],
    goal_test: GoalTest,
    last_vma_test: date | None,
    last_threshold_test: date | None,
    race_dates: tuple[date, ...],
    heavy_days: frozenset[date],
) -> TestSuggestion | None:
    """Demi-Cooper de fin de bloc, sans attendre une semaine allégée."""

    if last_vma_test is not None and last_vma_test >= goal_test.block_start:
        return None
    tests = [item for item in (last_vma_test, last_threshold_test) if item is not None]
    not_before = max([goal_test.window_start, *(item + timedelta(days=THRESHOLD_AFTER_VMA_DAYS) for item in tests)])
    for week in sorted(weeks, key=lambda item: item.week_start):
        if week.phase in NO_TEST_PHASES:
            continue
        chosen = _choose_day(week, today, race_dates, heavy_days, not_before)
        if chosen is not None:
            return TestSuggestion(
                test=HALF_COOPER, title=field_test(HALF_COOPER).title, day=chosen.day,
                replaces_session_id=chosen.easy_session_id,
                why=(
                    f"Fin de ton bloc « {goal_test.goal_label} » : ce test de 6 minutes mesure ce que "
                    "tu as gagné, et le coach recale tes allures sur ta nouvelle VMA."
                ),
                last_tested=last_vma_test,
            )
    return None
