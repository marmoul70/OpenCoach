"""Fatigue de fin de semaine : charge encaissée ou vraie récupération."""

from types import SimpleNamespace

from opencoach.coaching.weekly_fatigue import load_absorbed


def _signal(metric, level="normal", value=None):
    return SimpleNamespace(metric=metric, level=level, current_value=value)


def _readiness(*signals):
    return SimpleNamespace(signals=signals)


BODY = (_signal("hrv"), _signal("resting_hr"), _signal("sleep_duration"))


def test_form_after_the_long_run_with_a_good_body_is_absorbed():
    readiness = _readiness(*BODY, _signal("coros_recovery", value=93), _signal("training_load", "critical", -27))
    assert load_absorbed(readiness, critical_balance=-20)


def test_poor_night_means_real_fatigue():
    readiness = _readiness(_signal("hrv", "warning"), _signal("resting_hr"), _signal("training_load", "critical", -27))
    assert not load_absorbed(readiness, critical_balance=-20)


def test_low_watch_recovery_means_real_fatigue():
    readiness = _readiness(*BODY, _signal("coros_recovery", value=55), _signal("training_load", "critical", -27))
    assert not load_absorbed(readiness, critical_balance=-20)


def test_very_deep_form_stays_an_alert():
    readiness = _readiness(*BODY, _signal("training_load", "critical", -45))
    assert not load_absorbed(readiness, critical_balance=-20)


def test_without_body_measures_nothing_is_assumed():
    readiness = _readiness(_signal("training_load", "critical", -27))
    assert not load_absorbed(readiness, critical_balance=-20)


def test_no_load_alert_is_not_this_rule():
    assert not load_absorbed(_readiness(*BODY), critical_balance=-20)
