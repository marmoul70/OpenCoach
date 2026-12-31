"""FC douteuse : repérée sans fausse alerte, et jamais utilisée pour juger une séance."""

from __future__ import annotations

from opencoach.training.heart_rate_quality import assess_heart_rate_quality, is_on_foot

SECONDS = 40 * 60


def _times(n: int = SECONDS) -> list[float]:
    return [float(i) for i in range(n)]


def _normal_heart_rate(n: int = SECONDS) -> list[float]:
    # Monte doucement de 120 à 150, avec un peu de bruit.
    return [120 + 30 * i / n + (i % 7) * 0.6 for i in range(n)]


def test_une_sortie_normale_est_fiable():
    quality = assess_heart_rate_quality(_times(), _normal_heart_rate(), speeds=[3.0] * SECONDS, cadences=[170.0] * SECONDS)
    assert quality.reliable and quality.reason is None


def test_enregistrement_espace_toutes_les_5_s_reste_fiable():
    # Strava, montres en enregistrement « intelligent » : une FC toutes les 5 s, rien entre.
    heart_rate = [value if i % 5 == 0 else None for i, value in enumerate(_normal_heart_rate())]
    assert assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS).reliable


def test_capteur_perdu_la_moitie_de_la_sortie():
    heart_rate = [value if i < SECONDS // 2 else None for i, value in enumerate(_normal_heart_rate())]
    quality = assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS)
    assert not quality.reliable and "perdu" in quality.reason


def test_cadence_lue_comme_fc():
    cadence = [172.0 + (i % 3) for i in range(SECONDS)]
    quality = assess_heart_rate_quality(_times(), list(cadence), speeds=[3.0] * SECONDS, cadences=cadence)
    assert not quality.reliable and "cadence" in quality.reason


def test_cadence_par_jambe_doublee():
    cadence = [86.0] * SECONDS
    heart_rate = [172.0 + (i % 2) for i in range(SECONDS)]
    quality = assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS, cadences=cadence)
    assert not quality.reliable and "cadence" in quality.reason


def test_fc_bloquee():
    heart_rate = _normal_heart_rate()
    for i in range(600, 600 + 9 * 60):
        heart_rate[i] = 141.0
    quality = assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS)
    assert not quality.reliable and "bloquée" in quality.reason


def test_fc_au_dessus_de_la_fc_max():
    heart_rate = _normal_heart_rate()
    for i in range(1000, 1100):
        heart_rate[i] = 205.0
    quality = assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS, max_heart_rate=185)
    assert not quality.reliable and "FC max" in quality.reason


def test_fc_tres_basse_en_courant_mais_pas_a_velo():
    heart_rate = [70.0 + (i % 5) for i in range(SECONDS)]
    assert not assess_heart_rate_quality(_times(), heart_rate, speeds=[3.0] * SECONDS).reliable
    assert assess_heart_rate_quality(_times(), heart_rate, speeds=[6.0] * SECONDS, on_foot=False).reliable


def test_arret_au_feu_rouge_ne_compte_pas():
    # FC absente pendant un long arrêt (vitesse nulle) : seul le temps en mouvement compte.
    heart_rate = _normal_heart_rate()
    speeds = [3.0] * SECONDS
    for i in range(500, 500 + 10 * 60):
        heart_rate[i], speeds[i] = None, 0.0
    assert assess_heart_rate_quality(_times(), heart_rate, speeds=speeds).reliable


def test_sortie_trop_courte_jamais_jugee():
    assert assess_heart_rate_quality(_times(300), [None] * 300, speeds=[3.0] * 300).reliable


def test_a_pied():
    assert is_on_foot("TrailRun") and is_on_foot("Course extérieure") and is_on_foot("Randonnée")
    assert not is_on_foot("Vélo d'intérieur")


def test_le_mot_du_coach_le_dit():
    from opencoach.coaching.session_coach_note import NoteFacts, _common_points

    points = _common_points(None, "success", NoteFacts(heart_rate_issue="la montre a lu ta cadence à la place de ton cœur"))
    assert points and points[0].tag == "hr_unreliable"
    assert "à l'allure" in points[0].text


def test_analyse_et_debrief_sans_fc_douteuse():
    """Footing avec la cadence lue comme FC (172) : ni « trop intense », ni cible cardiaque jugée."""
    from opencoach.coaching.session_debrief import DebriefContext, build_session_debrief
    from opencoach.models import ActivityDetail, ActivityStream, ActivityStreams
    from opencoach.training.heart_rate_quality import without_unreliable_heart_rate
    from opencoach.training.session_execution.analyzer import analyze_session_execution
    from opencoach.training.session_execution.status import AssessmentStatus

    from test_session_debrief import make_activity, make_session

    seconds = 3600
    cadence = tuple(172.0 + (i % 3) for i in range(seconds))
    detail = ActivityDetail(
        provider_activity_id="1",
        intervals=(),
        streams=ActivityStreams(
            time=ActivityStream("time", tuple(float(i) for i in range(seconds))),
            heartrate=ActivityStream("heartrate", cadence),
            cadence=ActivityStream("cadence", cadence),
            velocity_smooth=ActivityStream("velocity_smooth", (2.8,) * seconds),
        ),
    )
    activity = make_activity(average_heart_rate=172.0)
    session = make_session("aerobic_easy")

    assessment = analyze_session_execution(session, activity, detail)
    intensity = assessment.intensity
    assert intensity.average_heart_rate.status is AssessmentStatus.INSUFFICIENT_DATA
    assert intensity.time_in_heart_rate_target.status is AssessmentStatus.INSUFFICIENT_DATA

    guarded_activity, _, quality = without_unreliable_heart_rate(activity, detail)
    assert guarded_activity.average_heart_rate is None and activity.average_heart_rate == 172.0
    result = build_session_debrief(
        session=session, activity=guarded_activity, assessment=assessment,
        context=DebriefContext(heart_rate_issue=quality.reason),
    )
    note = result.goal_analysis.insights.coach or {}
    said = [note.get("summary") or "", *note.get("points", [])]
    assert any("pas tenu compte de ta FC" in text for text in said), note
    assert "intense" not in (note.get("headline") or "").lower()
