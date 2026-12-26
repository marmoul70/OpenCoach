"""Catalogue des catégories de matériel (hors chaussures, vélos, montres)."""

GEAR_CATEGORIES: dict[str, str] = {
    "poles": "Bâtons",
    "hydration_vest": "Sac ou gilet d'hydratation",
    "flasks": "Flasques ou poche à eau",
    "headlamp": "Lampe frontale",
    "waterproof_jacket": "Veste imperméable",
    "waterproof_pants": "Surpantalon imperméable",
    "warm_layer": "Couche chaude",
    "gloves_hat": "Gants et bonnet",
    "survival_blanket": "Couverture de survie",
    "whistle": "Sifflet",
    "cup": "Gobelet",
    "cap_sunglasses": "Casquette et lunettes",
    "race_belt": "Porte-dossard",
    "microspikes": "Chaînes ou crampons",
    "gaiters": "Guêtres",
    "first_aid": "Trousse de secours",
    # Habillement courant : suivi dans le budget, jamais réclamé pour une course.
    "tshirt": "T-shirt ou maillot",
    "shorts": "Short ou cuissard",
    "tights": "Collant",
    "socks": "Chaussettes",
    "underwear": "Brassière ou sous-vêtement",
    "jacket": "Veste ou coupe-vent",
    # Renfo : le coach lit ce matériel (en service) pour composer les séances.
    "strength_band": "Élastique de renfo",
    "dumbbell": "Haltères",
    "kettlebell": "Kettlebell",
    "pullup_bar": "Barre de traction",
    "gym_membership": "Abonnement salle de sport",
    "exercise_mat": "Tapis de sol",
    "other": "Autre",
}

# Catégorie du Matériel → matériel du catalogue des exercices
# (`planning/sessions/exercises/catalog.EQUIPMENT`). Le tapis n'y figure pas :
# aucun exercice ne l'exige.
STRENGTH_GEAR: dict[str, str] = {
    "strength_band": "band",
    "dumbbell": "dumbbell",
    "kettlebell": "kettlebell",
    "pullup_bar": "bar",
    "gym_membership": "gym",
}

# Catégories qui ont un poids (haltères, kettlebell) ou une résistance (élastique).
WEIGHTED_CATEGORIES = frozenset({"dumbbell", "kettlebell"})
BAND_CATEGORIES = frozenset({"strength_band"})


def strength_load_fields(category: str, load_kg: float | None, band_level: str | None) -> dict:
    """Poids et résistance gardés seulement pour la catégorie qui les a (rien d'oublié d'un autre type)."""

    return {
        "load_kg": load_kg if category in WEIGHTED_CATEGORIES else None,
        "band_level": band_level if category in BAND_CATEGORIES else None,
    }


# Catégories rangées sous « Renfo » dans la page Budget et dans Matériel.
STRENGTH_CATEGORIES = frozenset({*STRENGTH_GEAR, "exercise_mat"})

# Catégories rangées sous « Habillement » dans la page Budget.
CLOTHING_CATEGORIES = frozenset({
    "tshirt",
    "shorts",
    "tights",
    "socks",
    "underwear",
    "jacket",
    "waterproof_jacket",
    "waterproof_pants",
    "warm_layer",
    "gloves_hat",
    "cap_sunglasses",
    "gaiters",
})
