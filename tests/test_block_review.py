"""Bilan d'un bloc : découpage, mesures comparées, suite."""

from datetime import date, timedelta

from opencoach.coaching.block_review import (
    Block,
    BlockFacts,
    PlanWeek,
    build_block_review,
    last_closed_block,
    split_blocks,
)

MONDAY = date(2027, 1, 4)


def _weeks(*kinds, start=MONDAY, focus=None):
    return [PlanWeek(start + timedelta(weeks=i), kind, focus) for i, kind in enumerate(kinds)]


def _facts(**changes):
    values = {
        "block": Block(tuple(_weeks("loading", "loading", "loading", "recovery", focus="climb")), closed=True),
        "today": date(2027, 2, 1),
        "planned": 16,
        "completed": 14,
        "minutes_per_week": 230.0,
        "previous_minutes_per_week": 180.0,
        "next_focus": "climb",
        "next_effect": "Les côtes reviennent plus souvent.",
    }
    return BlockFacts(**{**values, **changes})


def test_un_bloc_finit_avec_la_semaine_allegee():
    blocks = split_blocks(_weeks("loading", "loading", "loading", "recovery", "loading"))
    assert [(len(item.weeks), item.closed) for item in blocks] == [(4, True), (1, False)]


def test_bloc_long_coupe_et_semaine_manquante():
    assert [len(item.weeks) for item in split_blocks(_weeks(*["loading"] * 8))] == [6, 2]
    hole = _weeks("loading", "loading") + _weeks("loading", start=MONDAY + timedelta(weeks=3))
    assert [len(item.weeks) for item in split_blocks(hole)] == [2, 1]


def test_seul_un_bloc_fini_et_assez_long_est_juge():
    weeks = _weeks("loading", "loading", "recovery")
    sunday = MONDAY + timedelta(days=20)
    assert last_closed_block(weeks, today=sunday) is None
    assert last_closed_block(weeks, today=sunday + timedelta(days=1)).end == sunday
    assert last_closed_block(_weeks("loading", "recovery"), today=date(2027, 3, 1)) is None


def test_la_priorite_du_bloc_passe_en_premier():
    review = build_block_review(_facts(climb_change=8.0, threshold_pace=(285, 284), drift=(6, 10)))
    assert review.headline == "Le travail paie : la montée progresse."
    assert [(item.key, item.trend) for item in review.items] == [
        ("climb", "better"), ("endurance", "worse"), ("threshold", "stable"),
    ]
    assert "14 séances sur 16, 3 h 50" in review.summary and "contre 3 h 00" in review.summary
    assert review.next_title == "Bloc suivant : priorité à la montée"
    assert review.show_on_today
    assert not build_block_review(_facts(today=date(2027, 2, 4))).show_on_today


def test_bloc_troue_ne_conclut_pas():
    review = build_block_review(_facts(completed=6, climb_change=9.0))
    assert review.headline == "Un bloc trop coupé pour être jugé."
    assert "n'a pas pu se faire en entier" in review.next_text


def test_changement_de_priorite_et_absence_de_mesure():
    review = build_block_review(_facts(next_focus="endurance"))
    assert "On change de priorité" in review.next_text
    assert review.headline == "Un bloc fait, sans mesure assez fiable pour le juger."
    assert "équilibré" in build_block_review(_facts(next_focus="balanced")).next_title


def test_vma_et_seuil_dits_simplement():
    review = build_block_review(_facts(vma=(15.0, 15.6), threshold_pace=(290, 282)))
    texts = {item.key: item.text for item in review.items}
    assert texts["vma"] == "Ta VMA a monté : 15,6 km/h, contre 15,0 avant."
    assert "4:42 /km, contre 4:50" in texts["threshold"]
    assert "en progrès" in review.headline
