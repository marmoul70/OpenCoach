"""Une séance créée par l'application (renfo guidé, test) reste hors programme."""

from types import SimpleNamespace

from opencoach.coaching.weekly_debrief_facts import split_week_work
from opencoach.training.extra_session import is_extra_session


def _session(type_, prescription=None, status="completed", activity_id=None):
    return SimpleNamespace(type=type_, prescription=prescription, status=status, activity_id=activity_id, date=None, duration_minutes=20)


def test_renfo_guide_et_test_sont_en_plus():
    assert is_extra_session(_session("supplementary"))
    assert is_extra_session(_session("strength", {"strength_log_id": "x", "generated_strength": True}))
    assert is_extra_session(_session("strength", {"optional_strength": True}))
    assert is_extra_session(_session("physiological_test", {"field_test": "half_cooper"}))
    assert not is_extra_session(_session("strength_core", {"work_structure": {}}))
    assert not is_extra_session(_session("threshold", None))


def test_le_renfo_guide_ne_compte_pas_dans_le_programme():
    programme = _session("threshold")
    guided = _session("strength", {"strength_log_id": "x"})
    work = split_week_work([programme, guided], [])
    assert work.prescribed == (programme,)
    assert work.manual_extra == (guided,)
