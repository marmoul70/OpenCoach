"""Tâches planifiées : noms en français et prochain passage."""

import json
from pathlib import Path

from opencoach.api import tasks

SYSTEMD = Path(__file__).resolve().parents[1] / "systemd"


def test_every_installed_timer_has_a_french_name():
    for timer in SYSTEMD.glob("opencoach-*.timer"):
        assert tasks._task_label(timer.name, "Run something") != "Run something", timer.name


def test_next_run_of_an_interval_timer(monkeypatch):
    monkeypatch.setattr(
        tasks, "_run_systemctl", lambda *arguments: json.dumps([{"next": 1797106924935914}])
    )
    assert "2026-12-12" in tasks._next_run_from_list("opencoach-coros-sync.timer")
    monkeypatch.setattr(tasks, "_run_systemctl", lambda *arguments: "[]")
    assert tasks._next_run_from_list("opencoach-coros-sync.timer") is None
