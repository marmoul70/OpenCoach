"""Plafond par sortie : jamais plus de 15 % au-dessus de la plus longue des 30 derniers jours."""

from datetime import date, datetime, timedelta
from types import SimpleNamespace

from opencoach.planning.history.metrics import _longest_recent_run
from opencoach.planning.trajectory.service import _apply_run_spike_cap, run_spike_cap_minutes


def test_plafond_quinze_pour_cent_et_cinq_minutes_au_moins():
    assert run_spike_cap_minutes(None) is None
    assert run_spike_cap_minutes(100) == 115
    assert run_spike_cap_minutes(160) == 180  # 184 arrondi aux 5 min
    assert run_spike_cap_minutes(30) == 35  # +5 min au moins


def _activity(days_ago: int, minutes: int, sport: str = "Run"):
    return SimpleNamespace(
        sport_type=sport,
        start_at=datetime(2027, 1, 31) - timedelta(days=days_ago),
        moving_time_seconds=minutes * 60,
        elapsed_time_seconds=None,
    )


def test_plus_longue_sortie_des_trente_derniers_jours():
    activities = (_activity(3, 60), _activity(20, 95), _activity(40, 150), _activity(5, 120, "Vélo"))
    assert _longest_recent_run(activities, date(2027, 1, 31)) == 95
    assert _longest_recent_run((_activity(40, 150),), date(2027, 1, 31)) is None


def test_chaque_sortie_a_pied_est_plafonnee_mais_pas_le_renfo():
    from opencoach.planning.stimulus.training import TrainingStimulus as S

    import dataclasses

    @dataclasses.dataclass(frozen=True)
    class Intent:
        primary_stimulus: object
        duration_max_minutes: int | None
        duration_min_minutes: int | None
        required_modalities: tuple = ()

    @dataclasses.dataclass(frozen=True)
    class Slot:
        intent: Intent

    @dataclasses.dataclass(frozen=True)
    class Envelope:
        session_slots: tuple
        long_endurance_reference_minutes: float | None

    @dataclasses.dataclass(frozen=True)
    class Coaching:
        envelope: Envelope

    coaching = Coaching(Envelope(
        (Slot(Intent(S.LONG_ENDURANCE, 160, 90)), Slot(Intent(S.AEROBIC_EASY, None, 45)), Slot(Intent(S.STRENGTH_LOWER_BODY, 45, 15))),
        140.0,
    ))
    capped = _apply_run_spike_cap(coaching, longest_recent=60)
    long_run, easy, strength = capped.envelope.session_slots
    assert (long_run.intent.duration_max_minutes, long_run.intent.duration_min_minutes) == (65, 65)
    assert easy.intent.duration_max_minutes == 65
    assert strength.intent.duration_max_minutes == 45
    assert capped.envelope.long_endurance_reference_minutes == 65
    assert _apply_run_spike_cap(coaching, longest_recent=None) is coaching
