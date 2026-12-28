"""Bilan de la semaine du coach : règles pures, données neutres."""

from datetime import date, timedelta

from opencoach.coaching.weekly_review import (
    NextRace,
    WeekInputs,
    WeekPlan,
    WeekSession,
    build_weekly_review,
)

MONDAY = date(2030, 3, 4)


def _session(day, type_, title, minutes, status="completed", tags=()):
    return WeekSession(date(2030, 3, day), type_, title, minutes, status, tuple(tags))


def _inputs(**changes):
    values = dict(
        week_start=MONDAY,
        today=date(2030, 3, 10),
        planned=4,
        completed=4,
        skipped=0,
        supplementary=0,
        key_planned=1,
        key_completed=1,
        sessions=(
            _session(5, "threshold", "Seuil", 55, tags=("intervals_done", "reps_reserve")),
            _session(6, "aerobic_easy", "Endurance facile", 45, tags=("endurance_progress",)),
            _session(10, "long_endurance", "Sortie longue", 120, tags=("long_fade_terrain",)),
        ),
        plan=WeekPlan("build", 2, "loading", 300),
        next_plan=WeekPlan("build", 3, "recovery", 240),
        next_sessions=(
            _session(11, "aerobic_easy", "Endurance facile", 60, "planned"),
            _session(13, "strength_lower_body", "Renforcement", 20, "planned"),
            _session(17, "long_endurance", "Sortie longue", 100, "planned"),
        ),
        race=NextRace("Trail test", date(2030, 4, 20), 40.0, 1500.0),
        energy_ratings=(4, 5, 4),
        wellness_ratings=(5, 4, 4),
    )
    values.update(changes)
    return WeekInputs(**values)


def test_semaine_reussie_avant_semaine_allegee():
    review = build_weekly_review(_inputs())
    assert review.show_on_today
    assert review.headline == "Semaine réussie : tout le programme est fait."
    assert review.summary == (
        "Développement, semaine 2 validée. On allège la semaine prochaine pour que ton corps encaisse ce travail."
    )
    assert review.chips == ("4 séances sur 4", "Développement · semaine 2", "J-41 Trail test")
    assert [point.title for point in review.progress] == ["Ton endurance de base.", "Ton seuil."]
    assert review.work[0].title == "La fin des sorties longues en relief."
    assert "Trail test (40 km, 1\u202f500 m D+)" in review.work[0].text
    assert review.body == "Ressenti au top toute la semaine. La semaine allégée tombe bien."
    assert review.next_title == "Semaine allégée"
    assert review.next_text == (
        "3 séances, environ 3 h 00. Pas de séance dure : de l'endurance, du renforcement et une sortie longue."
    )
    assert [s.weekday for s in review.next_sessions] == ["Lun.", "Mer.", "Dim."]
    assert review.next_sessions[0].text.endswith("c'est le lendemain de la sortie longue.")


def test_lu_pendant_la_semaine_suivante_dit_cette_semaine():
    review = build_weekly_review(_inputs(today=date(2030, 3, 12)))
    assert review.summary.endswith("On allège cette semaine pour que ton corps encaisse ce travail.")
    assert review.next_label == "Cette semaine"
    assert build_weekly_review(_inputs()).next_label == "La semaine prochaine"


def test_seance_cle_manquee():
    review = build_weekly_review(_inputs(
        completed=3, skipped=1, key_completed=0, sessions=(), next_plan=WeekPlan("build", 3, "loading", 300),
    ))
    assert review.headline == "Semaine incomplète : une séance clé est passée à la trappe."
    assert "repart au même niveau" in review.summary
    assert review.work[0].title == "Les séances manquées."


def test_carte_masquee_apres_mercredi():
    assert not build_weekly_review(_inputs(today=date(2030, 3, 14))).show_on_today


def test_fatigue_et_coeur_qui_redescend_moins_vite():
    review = build_weekly_review(_inputs(energy_ratings=(2, 2, 3), recovery_trend="slower"))
    assert review.body.startswith("Énergie basse cette semaine")
    assert "redescend moins vite" in review.body


def test_sorties_ecourtees_signalees():
    sessions = (
        _session(5, "aerobic_easy", "Endurance facile", 60, tags=("cut_short",)),
        _session(7, "aerobic_easy", "Endurance facile", 60, tags=("cut_short",)),
    )
    review = build_weekly_review(_inputs(sessions=sessions))
    assert any(point.title == "La durée des sorties." for point in review.work)


def test_semaine_allegee_dite_comme_telle_et_reprise_annoncee():
    review = build_weekly_review(_inputs(
        plan=WeekPlan("build", 2, "recovery", 200),
        next_plan=WeekPlan("build", 3, "loading", 205),
    ))
    assert review.summary.startswith("Semaine allégée bien passée")
    assert "Semaine allégée" in review.chips
    assert review.next_title == "On repart à la hausse"


def test_durees_reelles_ecourtee_et_trop_longue():
    sessions = (
        WeekSession(date(2030, 3, 5), "aerobic_easy", "Endurance facile", 80, "completed", (), 43),
        WeekSession(date(2030, 3, 10), "long_endurance", "Sortie longue", 100, "completed", (), 115),
    )
    review = build_weekly_review(_inputs(sessions=sessions))
    assert review.headline == "Tout le programme est fait, mais une sortie a été écourtée."
    point = next(p for p in review.work if p.title == "La durée des sorties.")
    assert "Mardi, 43 min sur 1 h 20 prévues ; dimanche, 1 h 55 sur 1 h 40 prévues." in point.text


def test_une_seule_sortie_facile_rapide_n_est_pas_une_habitude():
    sessions = (
        _session(5, "aerobic_easy", "Endurance facile", 45, tags=("easy_too_fast",)),
        _session(7, "aerobic_easy", "Endurance facile", 45),
        _session(10, "long_endurance", "Sortie longue", 120),
    )
    review = build_weekly_review(_inputs(sessions=sessions))
    titles = [p.title for p in review.work]
    assert "Tes sorties faciles." not in titles
    assert "Une sortie facile." in titles


def test_consigne_propre_au_type_de_seance():
    review = build_weekly_review(_inputs(next_sessions=(
        _session(12, "uphill_threshold", "Seuil en montée", 70, "planned"),
    )))
    assert "régularité des montées" in review.next_sessions[0].text


def test_note_de_construction_reprise():
    review = build_weekly_review(_inputs(next_shape_note="Le 1er janvier tombe…"))
    assert review.next_shape_note == "Le 1er janvier tombe…"


def test_sur_quatre_semaines_et_face_a_la_course():
    from opencoach.coaching.coach_reading import PlannedPeak, WeekVolume

    weeks = tuple(
        WeekVolume(MONDAY - timedelta(days=7 * (3 - i)), m, longest)
        for i, (m, longest) in enumerate(((240, 100), (260, 110), (270, 115), (280, 120)))
    )
    review = build_weekly_review(_inputs(
        weeks=weeks,
        longest_recent_minutes=120,
        race=NextRace(
            "Trail test", date(2030, 4, 20), 40.0, 1500.0, 330,
            planned_peak=PlannedPeak(200, date(2030, 3, 25)),
        ),
    ))
    assert review.trend.startswith("Temps de course, semaine après semaine : 4 h → 4 h 20 → 4 h 30 → 4 h 40.")
    assert "Trail test (40 km, 1\u202f500 m D+, 5 h 30 visées), J-41" in review.race_gap
    assert "jusqu'à 3 h 20, la semaine du 25 mars ; la plus longue de tes six dernières semaines fait 2 h." in review.race_gap
    assert "Prochaine étape, dimanche : 1 h 40." in review.race_gap


def test_pas_de_rubriques_sans_historique():
    review = build_weekly_review(_inputs())
    assert review.trend is None and review.race_gap is None


def test_seance_en_plus_hors_de_la_semaine_suivante():
    # Étirements ajoutés par l'athlète le lundi : ni comptés, ni pris pour un footing.
    review = build_weekly_review(_inputs(next_sessions=(
        _session(11, "supplementary", "Étirements", 43),
        _session(12, "uphill_threshold", "Seuil en montée", 70, "planned"),
        _session(14, "aerobic_endurance", "Endurance active (seuil 1)", 75, "planned"),
        _session(17, "long_endurance", "Sortie longue", 145, "planned"),
    )))
    assert review.next_text == "3 séances, environ 4 h 50. 2 séances clés, le reste en endurance."
    assert [s.weekday for s in review.next_sessions] == ["Mar.", "Jeu.", "Dim."]
