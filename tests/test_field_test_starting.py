"""Démarrage : demi-Cooper après deux sorties, puis seuil ; ce que remplit chaque test."""

from datetime import date, timedelta

from opencoach.coaching.field_test_suggestion import PlannedDay, PlannedWeek, StartingState, suggest_test
from opencoach.coaching.field_tests import (
    HALF_COOPER,
    THRESHOLD_30,
    FieldTestResult,
    ProfileValues,
    _peak_heart_rate,
    profile_update,
)

MONDAY = date(2027, 3, 1)


def _week(start=MONDAY, week_type="loading", phase="base"):
    days = []
    for offset in range(7):
        day = start + timedelta(days=offset)
        if offset == 1:
            days.append(PlannedDay(day=day, loads=("easy",), easy_session_id=f"easy-{offset}"))
        elif offset == 5:
            days.append(PlannedDay(day=day, loads=("long",)))
        else:
            days.append(PlannedDay(day=day))
    return PlannedWeek(week_start=start, week_type=week_type, phase=phase, days=tuple(days))


def _suggest(today, *, runs, last_vma=None, last_threshold=None, start=MONDAY - timedelta(days=7)):
    return suggest_test(
        today=today,
        weeks=(_week(), _week(MONDAY + timedelta(days=7))),
        last_vma_test=last_vma,
        last_threshold_test=last_threshold,
        starting=StartingState(programme_start=start, runs_since_start=runs),
    )


def test_avant_deux_sorties_la_carte_attend():
    suggestion = _suggest(MONDAY, runs=1)
    assert suggestion.test == HALF_COOPER
    assert suggestion.day is None
    assert (suggestion.runs_done, suggestion.runs_needed) == (1, 2)


def test_apres_deux_sorties_le_demi_cooper_sans_semaine_allegee():
    suggestion = _suggest(MONDAY, runs=2)
    assert suggestion.test == HALF_COOPER
    # Footing du mardi remplacé, semaine de charge acceptée.
    assert suggestion.day == MONDAY + timedelta(days=1)
    assert suggestion.replaces_session_id == "easy-1"


def test_sorties_faites_sans_jour_libre_la_carte_reste():
    # Compte créé un samedi : seule la sortie longue reste, semaine suivante pas prête.
    saturday = MONDAY + timedelta(days=5)
    suggestion = suggest_test(
        today=saturday,
        weeks=(_week(),),
        last_vma_test=None,
        last_threshold_test=None,
        starting=StartingState(programme_start=MONDAY, runs_since_start=5),
    )
    assert suggestion.test == HALF_COOPER
    assert suggestion.day is None
    assert "semaine prochaine" in suggestion.why


def test_le_seuil_dix_jours_apres_la_vma():
    suggestion = _suggest(MONDAY, runs=5, last_vma=MONDAY - timedelta(days=3))
    assert suggestion.test == THRESHOLD_30
    assert suggestion.day >= MONDAY + timedelta(days=7)


def test_programme_ancien_regle_habituelle():
    # Programme commencé il y a 4 mois : pas de démarrage, pas de semaine allégée = rien.
    assert _suggest(MONDAY, runs=10, start=MONDAY - timedelta(days=120)) is None


def test_fc_max_ignore_un_pic_du_capteur():
    hearts = [170.0] * 30 + [240.0] + [185.0] * 10
    assert _peak_heart_rate(hearts, 0, len(hearts) - 1, len(hearts)) == 185


def _empty_profile(**values):
    base = dict(vma=None, max_heart_rate=None, resting_heart_rate=None, threshold_heart_rate_1=None,
                threshold_heart_rate_2=None, zones={})
    base.update(values)
    return ProfileValues(**base)


def test_demi_cooper_remplit_vma_fc_max_seuils_et_zones():
    update = profile_update(
        HALF_COOPER, FieldTestResult(test=HALF_COOPER, vma_kmh=14.2, max_heart_rate=190), _empty_profile(),
    )
    assert update.vma == 14.2
    assert update.max_heart_rate == 190
    assert update.threshold_heart_rate_2 == 171 and update.threshold_2_estimated
    assert update.threshold_heart_rate_1 == update.zones["z2"]
    assert update.zones["z5"] == 190
    assert len(update.lines) == 5


def test_demi_cooper_n_abaisse_jamais_la_fc_max_ni_n_ecrase_les_zones():
    profile = _empty_profile(max_heart_rate=195, threshold_heart_rate_2=175, threshold_heart_rate_1=160,
                             zones={"z1": 147, "z2": 156, "z3": 165, "z4": 173, "z5": 195})
    update = profile_update(HALF_COOPER, FieldTestResult(test=HALF_COOPER, vma_kmh=15.0, max_heart_rate=188), profile)
    assert update.max_heart_rate is None and update.zones is None
    assert update.threshold_heart_rate_2 is None and update.threshold_heart_rate_1 is None
    assert update.lines == ("VMA : 15,0 km/h",)


def test_seuil_recale_les_zones_et_le_seuil_1_estime():
    profile = _empty_profile(max_heart_rate=190, threshold_heart_rate_2=171, threshold_heart_rate_1=153,
                             threshold_1_estimated=True, zones={"z1": 144, "z2": 152, "z3": 161, "z4": 169, "z5": 190})
    update = profile_update(THRESHOLD_30, FieldTestResult(test=THRESHOLD_30, threshold_heart_rate=168), profile)
    assert update.threshold_heart_rate_2 == 168
    assert update.zones == {"z1": 141, "z2": 150, "z3": 158, "z4": 166, "z5": 190}
    assert update.threshold_heart_rate_1 == 150


def test_seuil_garde_un_seuil_1_mesure():
    profile = _empty_profile(max_heart_rate=190, threshold_heart_rate_1=148, zones={})
    update = profile_update(THRESHOLD_30, FieldTestResult(test=THRESHOLD_30, threshold_heart_rate=168), profile)
    assert update.threshold_heart_rate_1 is None


def test_jamais_deux_tests_a_moins_de_dix_jours():
    # Demi-Cooper fait samedi ; la semaine suivante est allégée : la règle
    # habituelle proposait le seuil trois jours après.
    saturday = MONDAY - timedelta(days=2)
    suggestion = suggest_test(
        today=saturday,
        weeks=(_week(week_type="recovery"),),
        last_vma_test=saturday,
        last_threshold_test=None,
        starting=StartingState(programme_start=MONDAY, runs_since_start=0),
    )
    assert suggestion is None or suggestion.day is None or suggestion.day >= saturday + timedelta(days=10)
