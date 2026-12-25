"""Bilan complet d'un mois (règles pures et route)."""

from opencoach.coaching.monthly_report import (
    NextRace,
    Programme,
    Wellness,
    WeekVolume,
    build_monthly_report,
    month_title,
)
from opencoach.coaching.monthly_summary import FinishedRace, MonthRunning


def _report(**overrides):
    values = dict(
        year=2026,
        month=11,
        running=MonthRunning(distance_km=150, elevation_gain_m=2400, minutes=900, count=14),
        previous=MonthRunning(distance_km=120, elevation_gain_m=2000, minutes=720, count=12),
        other_minutes=60,
        active_days=16,
        weeks=tuple(WeekVolume(week_start=f"2026-11-{day:02d}", minutes=200, distance_km=35) for day in (2, 9, 16, 23, 30)),
        programme=Programme(done=13, missed=1, cancelled=0, extra=2),
        wellness=Wellness(resting_hr=48, hrv=55, sleep_hours=7.6, ctl_start=50, ctl_end=56),
        previous_wellness=Wellness(resting_hr=48, hrv=55, sleep_hours=7.5),
    )
    values.update(overrides)
    return build_monthly_report(**values)


def test_titre_du_mois():
    assert month_title(2026, 11) == "Bilan de novembre 2026"
    assert month_title(2026, 10) == "Bilan d’octobre 2026"


def test_bon_mois():
    report = _report(races=(FinishedRace(name="Course A", time_minutes=95),), next_race=NextRace(name="Course B", days_left=30))
    assert report.completion_percent == 93
    assert report.highlights[0] == "150 km de course à pied en 14 sorties, +25 % par rapport à octobre."
    assert "Programme suivi : 13 séances faites sur 14." in report.highlights
    assert "2 séances en plus du programme." in report.highlights
    assert "Forme en hausse : charge de fond 50 → 56." in report.highlights
    assert "Course : Course A." in report.highlights
    assert report.advice == ("Prochaine course : Course B, dans 30 jours.",)


def test_mois_difficile():
    report = _report(
        programme=Programme(done=5, missed=7, cancelled=0, extra=0),
        active_days=8,
        wellness=Wellness(resting_hr=53, hrv=48, sleep_hours=6.5),
    )
    assert "7 séances manquées sur 12 : le coach a gardé le même niveau plutôt que de progresser." in report.highlights
    advice = " ".join(report.advice)
    assert "Pas le temps de tout faire ?" in advice
    assert "trois jours actifs" in advice
    assert "FC de repos plus haute qu’en octobre (53 contre 48 bpm)" in advice
    assert "VFC plus basse" in advice
    assert "Sommeil moyen de 6 h 30" in advice


def test_peu_de_seances_pas_de_jugement():
    report = _report(programme=Programme(done=0, missed=1, cancelled=0, extra=1))
    assert "Programme : 0 séance faite sur 1." in report.highlights
    assert not any("Pas le temps" in line for line in report.advice)
    assert "1 séance en plus du programme." in report.highlights
    assert report.completion_percent is None


def test_mois_vide():
    report = _report(
        running=MonthRunning(distance_km=0, elevation_gain_m=0, minutes=0, count=0),
        other_minutes=0,
        active_days=0,
        programme=Programme(done=0, missed=0, cancelled=0, extra=0),
        wellness=Wellness(),
    )
    assert report.highlights[0] == "Aucune activité enregistrée ce mois-ci."
    assert report.completion_percent is None


def test_route_refuse_un_mois_a_venir():
    from uuid import uuid4

    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id

    app = create_app()
    app.dependency_overrides[get_current_athlete_profile_id] = uuid4
    response = TestClient(app).get("/api/season-review/month", params={"year": 2100, "month": 1})
    assert response.status_code == 404
