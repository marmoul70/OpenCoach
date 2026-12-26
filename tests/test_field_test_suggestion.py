"""Tests de terrain proposés pendant une semaine allégée (jamais posés seuls)."""

from datetime import date, timedelta

from opencoach.coaching.field_test_suggestion import PlannedDay, PlannedWeek, suggest_test

MONDAY = date(2027, 3, 1)


def _week(loads: dict[int, tuple[str, ...]], *, week_type="recovery", phase="build", start=MONDAY, easy: dict[int, str] | None = None, blocked=()):
    easy = easy or {}
    return PlannedWeek(
        week_start=start,
        week_type=week_type,
        phase=phase,
        days=tuple(
            PlannedDay(
                day=start + timedelta(days=offset),
                loads=loads.get(offset, ()),
                easy_session_id=easy.get(offset),
                blocked=offset in blocked,
            )
            for offset in range(7)
        ),
    )


# Lundi repos, mardi footing, mercredi repos, jeudi qualité, vendredi repos, samedi footing, dimanche longue.
LIGHT = _week({1: ("easy",), 3: ("quality",), 5: ("easy",), 6: ("long",)}, easy={1: "s-mardi", 5: "s-samedi"})


def test_jamais_teste_footing_remplace():
    suggestion = suggest_test(today=MONDAY - timedelta(days=1), weeks=(LIGHT,), last_vma_test=None, last_threshold_test=None)
    assert suggestion.test == "half_cooper"
    # Mardi : ni la veille ni le lendemain d'une séance dure ; samedi est la veille de la sortie longue.
    assert suggestion.day == MONDAY + timedelta(days=1)
    assert suggestion.replaces_session_id == "s-mardi"
    assert "jamais mesuré ta VMA" in suggestion.why


def test_jour_libre_sans_footing():
    week = _week({3: ("quality",), 6: ("long",)})
    suggestion = suggest_test(today=MONDAY - timedelta(days=1), weeks=(week,), last_vma_test=None, last_threshold_test=None)
    assert suggestion.day == MONDAY
    assert suggestion.replaces_session_id is None


def test_test_recent_rien():
    recent = MONDAY - timedelta(days=30)
    assert suggest_test(today=MONDAY, weeks=(LIGHT,), last_vma_test=recent, last_threshold_test=recent) is None


def test_seuil_quand_la_vma_est_recente():
    suggestion = suggest_test(
        today=MONDAY - timedelta(days=1), weeks=(LIGHT,),
        last_vma_test=MONDAY - timedelta(days=20), last_threshold_test=MONDAY - timedelta(days=100),
    )
    assert suggestion.test == "threshold_30_min"
    assert "14 semaines" in suggestion.why


def test_semaine_de_charge_ou_affutage_rien():
    loading = _week(LIGHT_LOADS := {1: ("easy",)}, week_type="loading", easy={1: "x"})
    taper = _week(LIGHT_LOADS, phase="taper", easy={1: "x"})
    assert suggest_test(today=MONDAY - timedelta(days=1), weeks=(loading, taper), last_vma_test=None, last_threshold_test=None) is None


def test_pas_avant_une_course():
    race = MONDAY + timedelta(days=8)
    assert suggest_test(today=MONDAY - timedelta(days=1), weeks=(LIGHT,), last_vma_test=None, last_threshold_test=None, race_dates=(race,)) is None


def test_jours_bloques_et_passes_ignores():
    week = _week({3: ("quality",), 6: ("long",)}, blocked=(0, 1))
    suggestion = suggest_test(today=MONDAY, weeks=(week,), last_vma_test=None, last_threshold_test=None)
    # Lundi passé (aujourd'hui), mardi bloqué, mercredi veille de la qualité, vendredi veille de la longue.
    assert suggestion is None


def test_pas_le_lendemain_de_la_sortie_longue_d_avant():
    week = _week({3: ("quality",), 6: ("long",)})
    suggestion = suggest_test(
        today=MONDAY - timedelta(days=1), weeks=(week,), last_vma_test=None, last_threshold_test=None,
        heavy_days=frozenset({MONDAY - timedelta(days=1)}),
    )
    # Lundi : lendemain de la longue ; mardi est libre et loin des séances dures.
    assert suggestion.day == MONDAY + timedelta(days=1)
