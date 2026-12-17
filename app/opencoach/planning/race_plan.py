"""Plan de course personnalisé.

Pour chaque course prévue : temps estimé d'après la VMA et le profil,
lecture de l'objectif (réaliste, ambitieux, avec de la marge), stratégie
selon la priorité de la course, plafonds de fréquence cardiaque,
alimentation chiffrée, matériel et préparation des derniers jours.

Repère utilisé : le kilomètre-effort (km + D+ / 100), courant en trail.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from opencoach.planning.race_nutrition import (
    NutritionProductInput,
    ProductQuantity,
    RaceNutritionPlan,
    plan_race_nutrition,
)


@dataclass(frozen=True, slots=True)
class TrailReference:
    """Plus longue sortie trail récente : km-effort et temps en mouvement."""

    km_effort: float
    moving_minutes: float


@dataclass(frozen=True, slots=True)
class RacePlanInput:
    name: str
    date: date
    priority: str
    distance_km: float | None
    elevation_gain_m: float | None
    target_time_minutes: int | None
    vma_kmh: float | None = None
    experience: str | None = None
    zone_two_max_bpm: int | None = None
    zone_three_max_bpm: int | None = None
    zone_four_max_bpm: int | None = None
    carbohydrates_per_hour: float | None = None
    fluids_per_hour: float | None = None
    sodium_per_hour: float | None = None
    trail_shoe: str | None = None
    trail_reference: TrailReference | None = None
    nutrition_products: tuple[NutritionProductInput, ...] = ()
    aid_station_count: int | None = None


@dataclass(frozen=True, slots=True)
class RacePlanSection:
    title: str
    items: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class RaceFuel:
    """Ravitaillement en bref : glucides par heure et produits à emporter."""

    carbs_min_per_hour: int
    carbs_max_per_hour: int
    quantities: tuple[ProductQuantity, ...] = ()


@dataclass(frozen=True, slots=True)
class RacePlan:
    km_effort: float | None
    days_until: int
    estimated_time_min_minutes: int | None
    estimated_time_max_minutes: int | None
    recommended_time_minutes: int | None
    required_vma_percent: int | None
    verdict: str | None
    summary: str
    sections: tuple[RacePlanSection, ...]
    first_hour_max_bpm: int | None = None
    fuel: RaceFuel | None = None


# Part de la VMA tenable en km-effort sur un trail de 4 à 8 h.
_VMA_RATIO_BY_EXPERIENCE = {
    "beginner": (0.44, 0.50),
    "intermediate": (0.48, 0.55),
    "advanced": (0.53, 0.60),
    "expert": (0.56, 0.63),
}
_DEFAULT_VMA_RATIO = _VMA_RATIO_BY_EXPERIENCE["intermediate"]

_DEFAULT_CARBS = (60, 75)
_DEFAULT_FLUIDS_ML = (500, 750)
_DEFAULT_SODIUM_MG = (400, 700)
_GEL_CARBS_G = 25
# En dessous, de l'eau suffit.
_FUEL_FROM_MINUTES = 75


def build_race_plan(
    race: RacePlanInput,
    *,
    today: date,
) -> RacePlan:
    km_effort = _km_effort(race)
    estimate = _estimate_minutes(race, km_effort)
    primary = race.priority == "primary"

    recommended = None
    if estimate is not None:
        # Course de préparation : viser le bas de l'estimation, en contrôle.
        recommended = estimate[0] if primary else estimate[1]
        if primary and race.target_time_minutes:
            recommended = race.target_time_minutes

    required_percent = None
    verdict = None
    if km_effort and race.vma_kmh and race.target_time_minutes:
        speed = km_effort / (race.target_time_minutes / 60)
        ratio = speed / race.vma_kmh
        required_percent = round(ratio * 100)
    if estimate is not None and race.target_time_minutes:
        if race.target_time_minutes < estimate[0] * 0.95:
            verdict = "ambitious"
        elif race.target_time_minutes > estimate[1]:
            verdict = "comfortable"
        else:
            verdict = "realistic"

    # Préparation : on mange pour la durée réellement visée, plus longue.
    planned_minutes = (
        (race.target_time_minutes or recommended)
        if primary
        else (recommended or race.target_time_minutes)
    )

    products_plan = _products_plan(race, planned_minutes)

    sections = tuple(
        section
        for section in (
            _strategy_section(race, recommended, primary),
            _intensity_section(race, primary),
            _nutrition_section(race, planned_minutes, products_plan),
            _equipment_section(race, planned_minutes),
            _countdown_section(race, today),
            _rehearsal_section(race, today),
        )
        if section is not None and section.items
    )

    return RacePlan(
        km_effort=round(km_effort, 1) if km_effort else None,
        days_until=(race.date - today).days,
        estimated_time_min_minutes=estimate[0] if estimate else None,
        estimated_time_max_minutes=estimate[1] if estimate else None,
        recommended_time_minutes=recommended,
        required_vma_percent=required_percent,
        verdict=verdict,
        summary=_summary(race, estimate, verdict, required_percent, primary),
        sections=sections,
        first_hour_max_bpm=race.zone_two_max_bpm,
        fuel=_fuel(race, planned_minutes, products_plan),
    )


def _km_effort(race: RacePlanInput) -> float | None:
    if not race.distance_km:
        return None
    return race.distance_km + (race.elevation_gain_m or 0) / 100


def _estimate_minutes(
    race: RacePlanInput,
    km_effort: float | None,
) -> tuple[int, int] | None:
    """Fourchette de temps : VMA et, si possible, sorties trail réelles."""

    if not km_effort:
        return None
    estimates: list[tuple[float, float]] = []
    vma = _vma_estimate(race, km_effort)
    if vma is not None:
        estimates.append(vma)
    history = _history_estimate(race.trail_reference, km_effort)
    if history is not None:
        estimates.append(history)
    if not estimates:
        return None
    fastest = sum(low for low, _ in estimates) / len(estimates)
    slowest = sum(high for _, high in estimates) / len(estimates)
    return (_round_to(fastest, 5), _round_to(slowest, 5))


def _vma_estimate(
    race: RacePlanInput,
    km_effort: float,
) -> tuple[float, float] | None:
    if not race.vma_kmh:
        return None
    low, high = _VMA_RATIO_BY_EXPERIENCE.get(
        race.experience or "", _DEFAULT_VMA_RATIO
    )
    factor = _short_race_factor(km_effort)
    low, high = low * factor, high * factor
    return (
        km_effort / (race.vma_kmh * high) * 60,
        km_effort / (race.vma_kmh * low) * 60,
    )


# Les ratios ci-dessus valent pour 4 à 8 h d'effort. Sur un format
# court, la part de VMA tenable est plus élevée : jusqu'à +35 % à
# 12 km-effort, sans changement à partir de 40 km-effort.
_SHORT_RACE_KM_EFFORT = 12.0
_LONG_RACE_KM_EFFORT = 40.0
_SHORT_RACE_BONUS = 0.35


def _short_race_factor(km_effort: float) -> float:
    if km_effort >= _LONG_RACE_KM_EFFORT:
        return 1.0
    if km_effort <= _SHORT_RACE_KM_EFFORT:
        return 1.0 + _SHORT_RACE_BONUS
    share = (_LONG_RACE_KM_EFFORT - km_effort) / (
        _LONG_RACE_KM_EFFORT - _SHORT_RACE_KM_EFFORT
    )
    return 1.0 + _SHORT_RACE_BONUS * share


# Extrapolation de Riegel, plus pénalisante en trail que sur route.
_RIEGEL_EXPONENTS = (1.10, 1.20)


def _history_estimate(
    reference: TrailReference | None,
    km_effort: float,
) -> tuple[float, float] | None:
    if (
        reference is None
        or reference.km_effort <= 0
        or reference.moving_minutes <= 0
        or reference.km_effort >= km_effort
    ):
        return None
    ratio = km_effort / reference.km_effort
    return tuple(
        reference.moving_minutes * ratio**exponent
        for exponent in _RIEGEL_EXPONENTS
    )


def _summary(
    race: RacePlanInput,
    estimate: tuple[int, int] | None,
    verdict: str | None,
    required_percent: int | None,
    primary: bool,
) -> str:
    parts: list[str] = []
    if estimate is not None:
        source = (
            "ta VMA et tes sorties trail récentes"
            if race.trail_reference is not None and race.vma_kmh
            else "tes sorties trail récentes"
            if race.trail_reference is not None
            else "ta VMA"
        )
        parts.append(
            f"D'après {source}, ce parcours se boucle en "
            f"{format_duration(estimate[0])} à {format_duration(estimate[1])}."
        )
    if race.target_time_minutes and verdict is not None:
        target = format_duration(race.target_time_minutes)
        if verdict == "ambitious":
            parts.append(
                f"Ton objectif de {target} est ambitieux : il demande de "
                "courir plus vite que cette estimation."
            )
            if primary:
                parts.append(
                    "L'estimation suit ta progression : elle se mettra à "
                    "jour avec tes sorties trail et tes courses de "
                    "préparation."
                )
        elif verdict == "comfortable":
            parts.append(
                f"Ton objectif de {target} te laisse de la marge."
            )
        else:
            parts.append(f"Ton objectif de {target} est réaliste.")
    if not primary:
        parts.append(
            "Course de préparation : le but est de la finir en contrôle, "
            "pour reprendre l'entraînement vite derrière."
        )
    return " ".join(parts) or f"Plan de course pour {race.name}."


def _strategy_section(
    race: RacePlanInput,
    recommended: int | None,
    primary: bool,
) -> RacePlanSection:
    items: list[str] = []
    if recommended and not primary:
        items.append(
            f"Vise environ {format_duration(recommended)} : un temps "
            "raisonnable, sans te mettre dans le rouge."
        )
    if primary:
        items += [
            "Les 30 premières minutes plus lentes que tes sensations ne "
            "le permettent : la course se joue dans le dernier tiers.",
            "Montées régulières : marche active dès que la pente dépasse "
            "10-12 %, en gardant la même respiration.",
            "Descentes relâchées, pas courts : gagner du temps sans "
            "détruire les cuisses pour la suite.",
            "Si tout va bien au dernier tiers, accélère progressivement.",
        ]
    else:
        items += [
            "Pars franchement lentement : la première heure doit sembler "
            "facile.",
            "Marche toutes les montées raides, même au début.",
            "Profite-en pour répéter ta stratégie d'objectif : "
            "ravitaillement, matériel, gestion des montées.",
            "Pas de sprint final : finir frais, c'est récupérer en "
            "quelques jours au lieu de deux semaines.",
        ]
    if race.elevation_gain_m and race.distance_km:
        per_km = race.elevation_gain_m / race.distance_km
        if per_km >= 25 or race.elevation_gain_m >= 1000:
            items.append(
                f"Avec {int(race.elevation_gain_m)} m de D+, découpe la "
                "course en montées : regarde le profil et note les "
                "principales côtes et les ravitaillements."
            )
    return RacePlanSection(title="Stratégie", items=tuple(items))


def _intensity_section(
    race: RacePlanInput,
    primary: bool,
) -> RacePlanSection | None:
    if race.zone_two_max_bpm is None:
        return None
    items = [
        f"Première heure sous {race.zone_two_max_bpm} bpm, même si "
        "tu te sens très bien.",
    ]
    climb_cap = (
        race.zone_four_max_bpm
        if primary and race.zone_four_max_bpm
        else race.zone_three_max_bpm
    )
    if climb_cap:
        items.append(
            f"En montée, ne dépasse pas {climb_cap} bpm : au-delà, "
            "marche plus lentement."
        )
    items.append(
        "Sur le plat et en descente, reviens en endurance pour récupérer."
    )
    return RacePlanSection(title="Intensité", items=tuple(items))


def _span(low: str, high: str) -> str:
    """« 5 à 6 », ou « 5 » quand les deux bornes sont égales."""

    return low if low == high else f"{low} à {high}"


def _products_plan(
    race: RacePlanInput,
    minutes: int | None,
) -> RaceNutritionPlan | None:
    """Quantités précises d'après les produits enregistrés."""

    if not minutes or minutes < _FUEL_FROM_MINUTES:
        return None
    return plan_race_nutrition(
        minutes=minutes,
        products=race.nutrition_products,
        carbs_per_hour=race.carbohydrates_per_hour,
        fluids_per_hour_ml=race.fluids_per_hour,
        sodium_per_hour_mg=race.sodium_per_hour,
        aid_station_count=race.aid_station_count,
    )


def _fuel(
    race: RacePlanInput,
    minutes: int | None,
    products_plan: RaceNutritionPlan | None,
) -> RaceFuel | None:
    if not minutes or minutes < _FUEL_FROM_MINUTES:
        return None
    if products_plan is not None:
        carbs = products_plan.carbs_per_hour
        return RaceFuel(carbs, carbs, products_plan.quantities)
    low, high = _rate(race.carbohydrates_per_hour, _DEFAULT_CARBS)
    return RaceFuel(round(low), round(high))


def _nutrition_section(
    race: RacePlanInput,
    minutes: int | None,
    products_plan: RaceNutritionPlan | None,
) -> RacePlanSection | None:
    if not minutes or minutes < _FUEL_FROM_MINUTES:
        return None
    hours = minutes / 60
    carbs = _rate(race.carbohydrates_per_hour, _DEFAULT_CARBS)
    fluids = _rate(race.fluids_per_hour, _DEFAULT_FLUIDS_ML)
    sodium = _rate(race.sodium_per_hour, _DEFAULT_SODIUM_MG)
    fed_hours = max(hours - 0.5, 0.5)
    carbs_total = (_round_to(carbs[0] * fed_hours, 10), _round_to(carbs[1] * fed_hours, 10))
    gels = (round(carbs_total[0] / _GEL_CARBS_G), round(carbs_total[1] / _GEL_CARBS_G))
    fluids_line = (
        f"Boire {_span(f'{fluids[0]:g}', f'{fluids[1]:g}')} ml par heure, soit "
        f"{_span(_liters(fluids[0] * hours), _liters(fluids[1] * hours))} L au "
        "total : repère où remplir aux ravitaillements."
    )
    if products_plan is not None:
        items = [*products_plan.lines, fluids_line]
        if not race.carbohydrates_per_hour:
            items.append(
                "Objectif de glucides par défaut (70 g/h) : note dans la page "
                "Nutrition ce que tu supportes bien pour un plan sur mesure."
            )
        return RacePlanSection(title="Alimentation", items=tuple(items))
    items = [
        f"Sur environ {format_duration(minutes)} : {carbs_total[0]} à "
        f"{carbs_total[1]} g de glucides, soit {gels[0]} à {gels[1]} gels "
        "ou l'équivalent (boisson, barres, compote) : enregistre tes "
        "produits dans la page Nutrition pour des quantités précises.",
        fluids_line,
        f"Sodium : {sodium[0]:g} à {sodium[1]:g} mg par heure, davantage "
        "s'il fait chaud ou si tu transpires beaucoup.",
        "Une prise toutes les 20 à 30 min dès la 30e minute, sans "
        "attendre la faim.",
    ]
    if not any(
        (race.carbohydrates_per_hour, race.fluids_per_hour, race.sodium_per_hour)
    ):
        items.append(
            "Repères par défaut : note dans la page Nutrition ce que tu "
            "supportes bien pour un plan sur mesure."
        )
    return RacePlanSection(title="Alimentation", items=tuple(items))


def _equipment_section(
    race: RacePlanInput,
    minutes: int | None,
) -> RacePlanSection:
    shoe = race.trail_shoe or "Tes chaussures de trail"
    items = [
        f"{shoe}, déjà portées sur au moins une sortie longue.",
        "Sac ou ceinture avec 1 à 1,5 L de réserve d'eau.",
        "Veste imperméable, couverture de survie, sifflet et gobelet : "
        "souvent obligatoires, vérifie le règlement.",
    ]
    if race.elevation_gain_m and race.elevation_gain_m >= 1000:
        items.append(
            "Bâtons si le règlement les autorise : entraîne-toi avec "
            "avant, jamais de découverte le jour J."
        )
    if minutes and minutes >= 300:
        items.append(
            "Frontale si le départ ou l'arrivée se font de nuit."
        )
    return RacePlanSection(title="Matériel", items=tuple(items))


def _countdown_section(
    race: RacePlanInput,
    today: date,
) -> RacePlanSection:
    return RacePlanSection(
        title="Derniers jours",
        items=(
            "Semaine de course : volume réduit, quelques rappels "
            "d'intensité courts, pas de nouveauté.",
            "J-2 et J-1 : repos ou footing très court avec quelques "
            "accélérations ; repas simples et riches en féculents (menu dans "
            "« Tes repas avant la course »).",
            "Préparer le sac la veille, avec la liste du matériel.",
            "Le jour J : dernier repas 3 à 4 h avant le départ, déjà testé "
            "à l'entraînement ; échauffement de 10 min en marche et footing léger.",
        ),
    )


def _rehearsal_section(
    race: RacePlanInput,
    today: date,
) -> RacePlanSection | None:
    days = (race.date - today).days
    if days < 7:
        return None
    weeks = round(days / 7)
    return RacePlanSection(
        title=f"À tester d'ici là ({weeks} semaine{'s' if weeks > 1 else ''})",
        items=(
            "L'alimentation de course sur chaque sortie de plus de 2 h.",
            "Le sac chargé comme le jour J, au moins une fois.",
            "Le dernier repas d'avant course, avant une sortie longue.",
            "La marche active en montée, avec les bâtons si tu les prends.",
        ),
    )


def _rate(value: float | None, default: tuple[int, int]) -> tuple[float, float]:
    return (value, value) if value else default


def _round_to(value: float, step: int) -> int:
    return int(round(value / step) * step)


def _liters(milliliters: float) -> str:
    return f"{milliliters / 1000:.1f}".replace(".", ",")


def format_duration(minutes: int) -> str:
    hours, rest = divmod(int(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
