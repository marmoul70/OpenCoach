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
    "other": "Autre",
}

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
