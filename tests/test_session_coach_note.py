"""Le mot du coach après la séance : verdict, à retenir, pour la suite."""

from datetime import date, datetime

from opencoach.coaching.repetition_paces import RepetitionPace, RepetitionReview
from opencoach.coaching.session_coach_note import NoteFacts, build_coach_note
from opencoach.models import Activity, TrainingSession
from opencoach.training.session_execution.goal_analysis.models import (
    GoalComplianceStatus,
    GoalMetricAssessment,
    GoalType,
    MetricImportance,
    SessionGoalAnalysis,
)

OK = GoalComplianceStatus.OK


def _session(type_, minutes, day=20, title="Séance", intensity="easy"):
    return TrainingSession(
        id=None, date=date(2026, 12, day), type=type_, sport_type="Run", title=title,
        description="", duration_minutes=minutes, intensity=intensity,
    )


def _activity(minutes):
    return Activity(
        id=None, provider="coros", provider_activity_id="x", name="Course", sport_type="Run",
        start_at=datetime(2026, 12, 20, 9), moving_time_seconds=minutes * 60,
    )


def _goal(goal_type, status=OK, ceiling=OK):
    metrics = (
        (GoalMetricAssessment(key="time_under_heart_rate_ceiling", label="", importance=MetricImportance.PRIMARY, status=ceiling),)
        if goal_type is GoalType.ENDURANCE
        else ()
    )
    return SessionGoalAnalysis(
        goal_type=goal_type, objective="", overall_status=status, metrics=metrics,
        strengths=(), attention_points=(), debriefing="",
    )


def test_sortie_longue_vallonnee_reussie():
    note = build_coach_note(
        session=_session("long_endurance", 140),
        activity=_activity(132),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(
            climb_per_km=21, temperature_c=3, drift_percent=3.0, split_percent=-7,
            aerobic_effect=4.1,
            next_session=_session("aerobic_easy", 80, day=21, title="Endurance facile"),
        ),
    )
    assert note["status"] == "success"
    assert note["headline"] == "Le travail d'endurance est fait."
    assert note["summary"] == "Tu as tenu la durée en restant en aisance sur un parcours exigeant."
    assert note["points"][0].startswith("Le ralentissement de fin vient surtout du relief, pas d'un manque de fond")
    assert len(note["points"]) == 2
    assert note["next_step"] == (
        "Mange des glucides et des protéines dans l'heure, et dors bien. Demain, l'endurance "
        "facile reste vraiment facile : marche les montées si la FC grimpe."
    )
    assert note["next_session"]["title"] == "Endurance facile"
    assert note["tags"] == ["long_fade_terrain"]
    # Aucun chiffre de la page recopié.
    shown = " ".join(note["points"])
    assert "%" not in shown and "bpm" not in shown


def test_sortie_facile_trop_rapide():
    note = build_coach_note(
        session=_session("aerobic_easy", 45),
        activity=_activity(45),
        goal=_goal(GoalType.ENDURANCE, GoalComplianceStatus.NON_COMPLIANT, GoalComplianceStatus.NON_COMPLIANT),
        facts=NoteFacts(),
    )
    assert note["headline"] == "Trop rapide pour une sortie facile."
    assert note["summary"].startswith("Tu as passé trop de temps au-dessus de ta zone")
    assert "easy_too_fast" in note["tags"]


def test_fractionne_avec_reserve():
    rows = tuple(
        RepetitionPace(number=i + 1, seconds=300, distance_m=1050, pace=pace, flat_pace=None,
                       heart_rate=hr, status="in", gap=0)
        for i, (pace, hr) in enumerate([(288, 152), (286, 157), (285, 160), (282, 161)])
    )
    review = RepetitionReview(fastest=282, slowest=288, rows=rows, summary="", advice="Cherche la régularité.")
    note = build_coach_note(
        session=_session("threshold", 55, day=17, intensity="hard"),
        activity=_activity(55),
        goal=_goal(GoalType.INTERVALS),
        facts=NoteFacts(repetitions=review, next_session=_session("aerobic_easy", 45, day=18, title="Endurance facile")),
    )
    assert note["headline"] == "Séance de seuil réussie, avec de la réserve."
    assert note["summary"].startswith("La dernière répétition est la plus rapide")
    # Le résumé dit déjà la réserve : le point ne la répète pas.
    assert not any(point.startswith("Tu as fini plus vite") for point in note["points"])
    assert note["next_step"].startswith("Le prochain seuil sera un peu plus long")
    assert {"reps_reserve", "intervals_done"} <= set(note["tags"])


def test_gene_signalee_passe_avant_tout():
    note = build_coach_note(
        session=_session("aerobic_easy", 45),
        activity=_activity(45),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(pain_rating=2, next_session=_session("threshold", 55, day=22, title="Seuil")),
    )
    assert note["points"][0].startswith("Tu as signalé une gêne")
    assert note["next_step"] == "Repose-toi tant que la gêne est là."


def test_pas_de_mot_hors_course():
    goal = SessionGoalAnalysis(
        goal_type=GoalType.GENERIC, objective="", overall_status=OK, metrics=(),
        strengths=(), attention_points=(), debriefing="",
    )
    assert build_coach_note(session=_session("strength_core", 20), activity=_activity(20), goal=goal, facts=NoteFacts()) is None


def test_sortie_facile_ecourtee():
    # 43 min pour 80 prévues : le coach le dit, sans recopier les chiffres.
    note = build_coach_note(
        session=_session("aerobic_easy", 80),
        activity=_activity(43),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(),
    )
    assert "cut_short" in note["tags"]
    assert note["points"][0].startswith("Sortie plus courte que prévu")
    short = build_coach_note(
        session=_session("aerobic_easy", 80),
        activity=_activity(35),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(),
    )
    assert short["points"][0].startswith("Tu as couru moins de la moitié")
    full = build_coach_note(
        session=_session("aerobic_easy", 80),
        activity=_activity(70),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(),
    )
    assert "cut_short" not in full["tags"]


def test_sortie_longue_trop_longue_en_semaine_allegee():
    # 115 min pour 100 prévues, en semaine allégée : le titre nomme l'écart.
    note = build_coach_note(
        session=_session("long_endurance", 100),
        activity=_activity(115),
        goal=_goal(GoalType.ENDURANCE, status=GoalComplianceStatus.ATTENTION),
        facts=NoteFacts(week_type="recovery"),
    )
    assert note["headline"] == "Sortie longue faite, mais plus longue que prévu."
    assert "too_long" in note["tags"]
    assert any("semaine allégée" in text for text in [note["summary"], *note["points"]] if text)


def test_plus_longue_sortie_recente_rapportee_a_la_course():
    note = build_coach_note(
        session=_session("long_endurance", 150),
        activity=_activity(150),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(longest_recent_minutes=120, race_name="Course A", race_day=date(2027, 1, 30)),
    )
    assert "long_progress" in note["tags"]
    assert any("Course A (J-41)" in text for text in note["points"])


def test_dimanche_sans_semaine_suivante_annonce_le_programme():
    note = build_coach_note(
        session=_session("aerobic_easy", 60, day=27),
        activity=_activity(60),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(),
    )
    assert "arrive ce soir" in note["next_step"]


def test_ta_forme_et_face_a_ta_course_sans_doublon_dans_a_retenir():
    from opencoach.coaching.coach_reading import Reading

    note = build_coach_note(
        session=_session("long_endurance", 120),
        activity=_activity(120),
        goal=_goal(GoalType.ENDURANCE),
        facts=NoteFacts(
            drift_percent=3.0,
            longest_recent_minutes=100,
            race_name="Course A",
            race_day=date(2027, 2, 6),
            form=Reading("drift", "Ton cœur a dérivé comme d'habitude.", "long_solid"),
            race=Reading("race", "Pour Course A : il faudra allonger.", "race_gap"),
        ),
    )
    assert note["form"] == "Ton cœur a dérivé comme d'habitude."
    assert note["race"] == "Pour Course A : il faudra allonger."
    # Dérive et plus longue sortie déjà dites : pas répétées dans « À retenir ».
    assert not any("FC est restée stable" in point or "six dernières semaines" in point for point in note["points"])
    assert {"long_solid", "race_gap"} <= set(note["tags"])
