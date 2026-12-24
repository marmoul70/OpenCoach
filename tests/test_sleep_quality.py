from opencoach.coaching.morning_briefing import build_morning_briefing
from opencoach.coaching.sleep_quality import night_remark


def _night(stages, asleep=None):
    totals = {"awake": 0, "rem": 0, "light": 0, "deep": 0}
    for stage, minutes in stages:
        totals[stage] += minutes
    return {
        "stages": [{"stage": stage, "minutes": minutes} for stage, minutes in stages],
        "totals": totals,
        "asleep_minutes": asleep if asleep is not None else totals["rem"] + totals["light"] + totals["deep"],
    }


def test_nuit_normale_sans_remarque():
    assert night_remark(_night([("awake", 10), ("light", 200), ("deep", 80), ("rem", 100), ("awake", 15)])) is None


def test_nuit_hachee():
    remark = night_remark(_night([("awake", 30), ("light", 150), ("awake", 30), ("deep", 70), ("awake", 20), ("rem", 90), ("awake", 40)]))
    assert remark.startswith("Nuit hachée : 50 min")


def test_eveil_du_debut_et_de_la_fin_ignore():
    assert night_remark(_night([("awake", 60), ("light", 200), ("deep", 80), ("rem", 100), ("awake", 60)])) is None


def test_peu_de_sommeil_profond():
    remark = night_remark(_night([("light", 300), ("deep", 25), ("rem", 100)]))
    assert remark.startswith("Peu de sommeil profond cette nuit (25 min)")


def test_nuit_courte_laissee_a_la_duree():
    assert night_remark(_night([("light", 200), ("deep", 10), ("rem", 50)])) is None


def test_remarque_dans_le_briefing_du_matin():
    body = build_morning_briefing(score=80, briefing_lines=("Feu vert.",), night_remark="Nuit hachée : 50 min.").body
    assert body == "Feu vert. Nuit hachée : 50 min."
