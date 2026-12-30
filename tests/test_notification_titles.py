from opencoach.api.notifications import readable_title


def test_ancien_briefing_affiche_en_pourcentage():
    assert readable_title("Ce matin · forme 60/100") == "Ce matin · forme 60\u00a0%"
    assert readable_title("Ce matin · forme 93\u00a0%") == "Ce matin · forme 93\u00a0%"
    # Seul le score de forme est concerné.
    assert readable_title("Bilan : 3/100 séances") == "Bilan : 3/100 séances"
