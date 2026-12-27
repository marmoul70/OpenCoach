"""50 ans et plus : 72 h entre deux séances dures."""

from datetime import date

from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.masters_spacing import age_on, is_masters, space_hard_sessions
from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday as W
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot

T = TrainingStimulus


def _slot(day, stimulus, importance=SessionIntentImportance.IMPORTANT):
    intent = SessionIntent(
        primary_stimulus=stimulus, secondary_stimuli=(), importance=importance,
        specificity=SpecificityLevel.MODERATE, substitution=SubstitutionPolicy.ALLOWED,
        preferred_modalities=(TrainingModality.RUNNING,), required_modalities=(),
        duration_min_minutes=40, duration_max_minutes=60,
    )
    return WeeklySessionIntentSlot(
        slot_id=f"{day.value}-{stimulus.value}", day=day, intent=intent,
        fatigue_budget=FatigueBudget.MODERATE, duration_available_minutes=60,
    )


def _by_day(slots):
    return {slot.day: slot.intent.primary_stimulus for slot in slots}


def test_age_a_une_date() -> None:
    assert age_on("1970-05-01", date(2027, 4, 30)) == 56
    assert age_on("1970-05-01", date(2027, 5, 1)) == 57
    assert age_on("", date(2027, 1, 1)) is None
    assert age_on("pas une date", date(2027, 1, 1)) is None
    assert is_masters(50) and not is_masters(49) and not is_masters(None)


def test_seances_dures_espacees_deja_rien_ne_bouge() -> None:
    slots = (_slot(W.TUESDAY, T.VO2MAX), _slot(W.FRIDAY, T.THRESHOLD), _slot(W.SUNDAY, T.LONG_ENDURANCE))
    # Vendredi est l'avant-veille de la sortie longue : permis.
    result, changed = space_hard_sessions(slots, available_days=(W.TUESDAY, W.FRIDAY, W.SUNDAY))
    assert not changed and result == slots


def test_seance_trop_proche_echangee_avec_un_footing() -> None:
    slots = (
        _slot(W.TUESDAY, T.VO2MAX, SessionIntentImportance.KEY),
        _slot(W.THURSDAY, T.THRESHOLD),
        _slot(W.FRIDAY, T.AEROBIC_EASY),
        _slot(W.SUNDAY, T.LONG_ENDURANCE),
    )
    result, changed = space_hard_sessions(slots, available_days=(W.TUESDAY, W.THURSDAY, W.FRIDAY, W.SUNDAY))
    assert changed
    assert _by_day(result) == {
        W.TUESDAY: T.VO2MAX, W.THURSDAY: T.AEROBIC_EASY, W.FRIDAY: T.THRESHOLD, W.SUNDAY: T.LONG_ENDURANCE,
    }


def test_sans_place_la_seance_passe_au_seuil_1() -> None:
    slots = (_slot(W.TUESDAY, T.VO2MAX), _slot(W.THURSDAY, T.THRESHOLD), _slot(W.SATURDAY, T.LONG_ENDURANCE))
    result, changed = space_hard_sessions(slots, available_days=(W.TUESDAY, W.THURSDAY, W.SATURDAY))
    assert changed
    assert _by_day(result) == {W.TUESDAY: T.VO2MAX, W.THURSDAY: T.AEROBIC_ENDURANCE, W.SATURDAY: T.LONG_ENDURANCE}


def test_jamais_la_veille_ni_le_lendemain_de_la_sortie_longue() -> None:
    slots = (_slot(W.SATURDAY, T.THRESHOLD), _slot(W.SUNDAY, T.LONG_ENDURANCE), _slot(W.WEDNESDAY, T.AEROBIC_EASY))
    result, _ = space_hard_sessions(slots, available_days=(W.WEDNESDAY, W.SATURDAY, W.SUNDAY))
    assert _by_day(result)[W.WEDNESDAY] is T.THRESHOLD
