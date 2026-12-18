"""Quantités de ravitaillement d'une course à partir des produits de l'athlète.

L'athlète enregistre ses produits (gel, compote, poudre de boisson…) avec
leurs glucides et leur sodium par portion. Pour une course, on calcule :
- la poudre : combien de flasques en contiennent, et à quels ravitos
  (toutes, une sur deux, un ravito sur deux…) ;
- les compotes ou barres : une toutes les 2 à 3 h, au plus 40 % du reste ;
- les gels : ce qui manque, les caféinés réservés à la seconde moitié ;
- le bilan glucides et sodium par heure, et le sodium qui manque.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

PRODUCT_KINDS = {
    "gel": "Gel",
    "compote": "Compote",
    "drink": "Poudre de boisson",
    "bar": "Barre",
    "chew": "Pâte de fruits / gommes",
    "other": "Autre",
}

_DEFAULT_CARBS_PER_HOUR = 70
_DEFAULT_FLUIDS_PER_HOUR_ML = 600
_DEFAULT_SODIUM_PER_HOUR_MG = 500
_DEFAULT_FLASK_ML = 500
# Part des glucides apportée par la boisson quand il y a aussi des gels.
_DRINK_SHARE = 0.35
# Les aliments « lents » (compote, barre) : au plus 40 % du reste.
_SLOW_SHARE_MAX = 0.4


@dataclass(frozen=True, slots=True)
class NutritionProductInput:
    kind: str
    name: str
    carbohydrates_g: float
    sodium_mg: float | None = None
    caffeine_mg: float | None = None
    serving_volume_ml: float | None = None
    product_id: str | None = None


@dataclass(frozen=True, slots=True)
class ProductQuantity:
    name: str
    kind: str
    count: int
    product_id: str | None = None


@dataclass(frozen=True, slots=True)
class Intake:
    """Une prise pendant la course, en minutes depuis le départ."""

    minute: int
    kind: str
    name: str
    caffeine: bool = False


@dataclass(frozen=True, slots=True)
class RaceNutritionPlan:
    quantities: tuple[ProductQuantity, ...]
    carbs_per_hour: int
    sodium_per_hour: int
    lines: tuple[str, ...]
    # Pour la frise de la page Nutrition : objectifs retenus et heure de chaque prise.
    minutes: int = 0
    carbs_target: int = 0
    sodium_target: int = 0
    fluids_per_hour_ml: int = 0
    schedule: tuple[Intake, ...] = ()
    drink_minutes: tuple[int, ...] = ()
    spare_kind: str | None = None


def _plural(count: int, word: str) -> str:
    return f"{count} {word}{'s' if count > 1 and not word.endswith('s') else ''}"


_UNIT = {"gel": "gel", "compote": "compote", "bar": "barre", "chew": "sachet", "other": "portion", "drink": "dose"}


def _label(quantity: ProductQuantity) -> str:
    unit = _UNIT.get(quantity.kind, "portion")
    return f"{_plural(quantity.count, unit)} {quantity.name}"


def _powder_pattern(
    wanted: float, fills: int, occasions: int | None, only_drink: bool,
) -> tuple[int, str]:
    """(doses, consigne) : la consigne simple dont le nombre de doses est le plus proche."""

    if only_drink:
        return fills, "dans toutes tes flasques"
    if occasions and occasions > 1:
        per_occasion = max(1, round(fills / occasions))
        options = [
            (fills, "dans toutes tes flasques, à chaque ravito"),
            (occasions, "dans une flasque à chaque ravito, eau plate dans l'autre")
            if per_occasion > 1 else (occasions, "à chaque ravito"),
            (math.ceil(occasions / 2), "dans une flasque, un ravito sur deux (départ compris)"),
            (1, "dans une flasque au départ seulement"),
        ]
    else:
        options = [
            (fills, "dans toutes tes flasques"),
            (math.ceil(fills / 2), "dans une flasque sur deux"),
            (math.ceil(fills / 3), "dans une flasque sur trois"),
            (1, "dans une seule flasque"),
        ]
    # À nombre de doses égal, la consigne la plus simple (la dernière) l'emporte.
    simplest = {count: text for count, text in options}
    doses, text = min(simplest.items(), key=lambda option: (abs(option[0] - wanted), option[0]))
    return max(1, doses), text


def plan_race_nutrition(
    *,
    minutes: float,
    products: list[NutritionProductInput] | tuple[NutritionProductInput, ...],
    carbs_per_hour: float | None = None,
    fluids_per_hour_ml: float | None = None,
    sodium_per_hour_mg: float | None = None,
    aid_station_count: int | None = None,
) -> RaceNutritionPlan | None:
    usable = [product for product in products if product.carbohydrates_g and product.carbohydrates_g > 0]
    if not usable or minutes < 75:
        return None

    hours = minutes / 60
    fed_hours = max(hours - 0.5, 0.5)
    carbs_rate = carbs_per_hour or _DEFAULT_CARBS_PER_HOUR
    fluids_rate = fluids_per_hour_ml or _DEFAULT_FLUIDS_PER_HOUR_ML
    sodium_rate = sodium_per_hour_mg or _DEFAULT_SODIUM_PER_HOUR_MG
    carbs_needed = carbs_rate * fed_hours

    by_kind: dict[str, list[NutritionProductInput]] = {}
    for product in usable:
        by_kind.setdefault(product.kind, []).append(product)
    drink = max(by_kind.get("drink", []), key=lambda item: item.carbohydrates_g, default=None)
    solids = [product for product in usable if product.kind != "drink"]

    quantities: list[ProductQuantity] = []
    lines: list[str] = []
    schedule: list[Intake] = []
    drink_minutes: list[int] = []
    carbs = 0.0
    sodium = 0.0

    # 1) Boisson.
    if drink is not None:
        flask_ml = drink.serving_volume_ml or _DEFAULT_FLASK_ML
        fills = max(1, math.ceil(fluids_rate * hours / flask_ml))
        occasions = aid_station_count + 1 if aid_station_count else None
        wanted = carbs_needed * (1 if not solids else _DRINK_SHARE) / drink.carbohydrates_g
        doses, pattern = _powder_pattern(wanted, fills, occasions, only_drink=not solids)
        quantities.append(ProductQuantity(drink.name, "drink", doses, drink.product_id))
        # Flasques avec de la poudre, réparties sur la course.
        drink_minutes = [round(index * minutes / doses / 5) * 5 for index in range(doses)]
        carbs += doses * drink.carbohydrates_g
        sodium += doses * (drink.sodium_mg or 0)
        lines.append(
            f"Poudre {drink.name} (1 dose pour {round(flask_ml)} ml) : {pattern}, "
            f"soit {_plural(doses, 'dose')} à préparer en sachets."
        )

    remaining = max(0.0, carbs_needed - carbs)

    # 2) Aliments lents : compote toutes les 2 h, barre toutes les 3 h.
    slow_budget = remaining * _SLOW_SHARE_MAX
    rhythm: list[str] = []
    for kind, every_hours, word in (("compote", 2, "compote"), ("bar", 3, "barre")):
        product = max(by_kind.get(kind, []), key=lambda item: item.carbohydrates_g, default=None)
        if product is None or hours < every_hours:
            continue
        count = min(int(hours // every_hours), int(slow_budget // product.carbohydrates_g))
        if not solids or all(item.kind == kind for item in solids):
            count = math.ceil(remaining / product.carbohydrates_g)
        if count <= 0:
            continue
        quantities.append(ProductQuantity(product.name, kind, count, product.product_id))
        schedule.extend(
            Intake(minute, kind, product.name)
            for minute in _spread(count, minutes, first=every_hours * 60, every=every_hours * 60)
        )
        carbs += count * product.carbohydrates_g
        sodium += count * (product.sodium_mg or 0)
        slow_budget -= count * product.carbohydrates_g
        rhythm.append(f"une {word} toutes les {every_hours} h environ")

    remaining = max(0.0, carbs_needed - carbs)

    # 3) Gels (ou gommes), le complément ; caféine en seconde moitié.
    gels = by_kind.get("gel") or by_kind.get("chew") or by_kind.get("other") or []
    if gels and remaining > 0:
        plain = [item for item in gels if not item.caffeine_mg]
        caffeinated = [item for item in gels if item.caffeine_mg]
        main = max(plain or gels, key=lambda item: item.carbohydrates_g)
        caffeine_count = 0
        caffeine = None
        if caffeinated and plain and hours >= 2.5:
            caffeine = max(caffeinated, key=lambda item: item.carbohydrates_g)
            caffeine_count = max(1, round(hours / 3))
            caffeine_count = min(caffeine_count, math.ceil(remaining / caffeine.carbohydrates_g))
            remaining -= caffeine_count * caffeine.carbohydrates_g
        count = max(0, math.ceil(max(0.0, remaining) / main.carbohydrates_g))
        if count:
            quantities.append(ProductQuantity(main.name, main.kind, count, main.product_id))
            carbs += count * main.carbohydrates_g
            sodium += count * (main.sodium_mg or 0)
        if caffeine is not None and caffeine_count:
            quantities.append(ProductQuantity(caffeine.name, caffeine.kind, caffeine_count, caffeine.product_id))
            carbs += caffeine_count * caffeine.carbohydrates_g
            sodium += caffeine_count * (caffeine.sodium_mg or 0)
        total = count + caffeine_count
        # Les caféinés prennent les dernières places, en seconde moitié.
        gap = max(10, round(fed_hours * 60 / total / 5) * 5) if total else None
        for index, minute in enumerate(_spread(total, minutes, first=30, every=gap)):
            late = caffeine is not None and index >= total - caffeine_count
            product = caffeine if late and caffeine is not None else main
            schedule.append(Intake(minute, product.kind, product.name, caffeine=late))
        if total:
            interval = max(10, round(fed_hours * 60 / total / 5) * 5)
            unit = "gel" if main.kind == "gel" else "prise"
            rhythm.insert(0, f"un {unit} toutes les {interval} min environ dès la 30e minute")
            if caffeine_count:
                rhythm.append(
                    f"{_plural(caffeine_count, 'gel')} {caffeine.name} (caféine) à partir de la mi-course"
                )

    if not quantities:
        return None

    order = {"gel": 0, "chew": 1, "compote": 2, "bar": 3, "other": 4, "drink": 5}
    quantities.sort(key=lambda item: order.get(item.kind, 9))
    labels = [_label(item) for item in quantities]
    packing = ", ".join(labels[:-1]) + (" et " if len(labels) > 1 else "") + labels[-1]
    spare = next((item for item in quantities if item.kind in {"gel", "chew"}), None)
    lines.insert(
        0,
        f"À emporter : {packing}"
        + (f" (+1 {_UNIT[spare.kind]} de secours)" if spare else "")
        + ".",
    )
    if rhythm:
        lines.append("Rythme : " + ", ".join(rhythm) + ".")

    carbs_hour = round(carbs / fed_hours)
    sodium_hour = round(sodium / hours)
    lines.append(
        f"Bilan : environ {carbs_hour} g de glucides par heure (objectif {round(carbs_rate)} g)"
        f" et {sodium_hour} mg de sodium par heure (objectif {round(sodium_rate)} mg)."
    )
    missing = sodium_rate - sodium_hour
    if missing >= 150:
        lines.append(
            f"Il manque environ {round(missing / 50) * 50} mg de sodium par heure : ajoute des "
            "pastilles de sel ou une poudre plus salée, surtout s'il fait chaud."
        )
    return RaceNutritionPlan(
        quantities=tuple(quantities),
        carbs_per_hour=carbs_hour,
        sodium_per_hour=sodium_hour,
        lines=tuple(lines),
        minutes=round(minutes),
        carbs_target=round(carbs_rate),
        sodium_target=round(sodium_rate),
        fluids_per_hour_ml=round(fluids_rate),
        schedule=tuple(sorted(schedule, key=lambda intake: intake.minute)),
        drink_minutes=tuple(drink_minutes),
        spare_kind=spare.kind if spare else None,
    )


def _spread(count: int, minutes: float, *, first: int, every: int | None = None) -> list[int]:
    """Heures de `count` prises : au rythme `every` s'il tient dans la course, sinon réparties
    régulièrement entre la 30e minute et 10 min de l'arrivée ; arrondies à 5 min."""

    if count <= 0:
        return []
    last = max(first, minutes - 10)
    if every is not None and first + (count - 1) * every <= last:
        times = [first + index * every for index in range(count)]
    else:
        step = (last - 30) / count
        times = [30 + (index + 0.5) * step for index in range(count)]
    return [round(time / 5) * 5 for time in times]
