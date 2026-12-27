"""Ce que la montre suit pendant une séance : allure, FC ou sensation.

Source unique, partagée par l'envoi à COROS et par la page d'une séance.
"""

from __future__ import annotations

# Séances guidées au ressenti : la fréquence cardiaque et l'allure n'y sont pas
# des cibles pertinentes (côtes courtes, descentes techniques) ; une étape sans cible pilotable est envoyée
# sans intensité.
FEEL_GUIDED_SESSION_TYPES = frozenset(
    {
        "uphill_strength",
        "uphill_strength_endurance",
        "downhill_specificity",
        "pre_race_activation",
        # Test de terrain : effort maximal ou au seuil, sans allure imposée.
        "physiological_test",
    }
)

# Séances à allure imposée (demande de l'athlète, 2026-12-15) : les étapes de
# travail sont guidées à l'allure, plus simple à tenir que la FC ; la FC reste
# un repère dans les consignes. Échauffement, récupérations et retour au calme
# restent à la FC.
PACE_GUIDED_SESSION_TYPES = frozenset(
    {
        "aerobic_endurance",
        "tempo",
        "threshold",
        "vo2max",
        "speed_development",
        # Allure objectif (semi, marathon) : blocs guidés à l'allure du jour J.
        "race_specific",
    }
)


def pace_guided(session_type: str, prescription: dict | None) -> bool:
    """Travail guidé à l'allure : type d'allure, et pour la séance spécifique, une vraie allure.

    La séance spécifique n'a une allure que pour un semi ou un marathon sur
    route avec une VMA connue ; en trail, elle reste à la FC ou au ressenti.
    """

    if session_type not in PACE_GUIDED_SESSION_TYPES:
        return False
    if session_type != "race_specific":
        return True
    intensity = (prescription or {}).get("intensity")
    targets = intensity.get("targets") if isinstance(intensity, dict) else None
    return any(
        isinstance(target, dict) and target.get("reference") == "vma_percent"
        for target in targets or ()
    )
