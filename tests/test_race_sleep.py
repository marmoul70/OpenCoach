from datetime import date, time

from opencoach.planning.race_sleep import build_sleep_plan, usual_sleep_minutes, wake_time


def test_duree_habituelle_mediane_sinon_8_h():
    assert usual_sleep_minutes([7 * 3600] * 9) == (480, False)
    assert usual_sleep_minutes([7 * 3600 + 20 * 60] * 12) == (440, True)


def test_reveil_avant_le_premier_repas_sinon_3_h_avant_le_depart():
    assert wake_time(time(9, 30), time(6, 30)) == time(6, 0)
    assert wake_time(time(9, 30), None) == time(6, 30)


def test_trois_nuits_et_coucher_de_la_veille():
    plan = build_sleep_plan(
        race_date=date(2027, 3, 14), start=time(9, 30), first_meal=time(6, 30),
        recent_seconds=[7 * 3600] * 20, measured={date(2027, 3, 12): (8 * 3600, 82.0)},
    )
    assert [night.label for night in plan.nights] == ["Trois nuits avant", "Deux nuits avant", "La nuit d'avant"]
    assert plan.nights[0].target_minutes == 450
    assert plan.nights[0].measured_minutes == 480
    assert plan.nights[2].bedtime == time(22, 45)
    assert "Réveil à 6 h" in plan.nights[2].advice
