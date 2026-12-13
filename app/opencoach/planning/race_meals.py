"""Menu simple des 48 h avant une course, calé sur l'heure de départ.

Règles fixes : plats de tous les jours (pâtes, riz, poulet, jambon, pain,
banane), portions de féculents selon le poids, moins de fibres et de gras à
l'approche de la course, dernier repas 3 à 4 h avant le départ, fruit
une heure avant.
"""

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from opencoach.planning.race_calendar import format_clock

# Sans heure connue, départ supposé à 8 h (comme la météo et la fiche).
DEFAULT_START = time(8, 0)
DEFAULT_WEIGHT_KG = 70.0

# En dessous, les réserves habituelles suffisent : portions normales.
LONG_RACE_MINUTES = 90
_LONG_RACE_KM_EFFORT = 15.0


@dataclass(frozen=True, slots=True)
class RaceMealsInput:
    race_date: date
    start_time: time | None = None
    weight_kg: float | None = None
    duration_minutes: int | None = None
    km_effort: float | None = None


@dataclass(frozen=True, slots=True)
class Meal:
    at: datetime
    title: str
    foods: tuple[str, ...]
    tip: str | None = None
    swap: str | None = None
    # Dernier repas avant le départ.
    last_meal: bool = False


@dataclass(frozen=True, slots=True)
class MealDay:
    date: date
    label: str
    advice: str
    meals: tuple[Meal, ...]


@dataclass(frozen=True, slots=True)
class RaceMeals:
    start: datetime
    start_assumed: bool
    weight_assumed: bool
    long_race: bool
    summary: str
    days: tuple[MealDay, ...]
    notes: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class _Portions:
    starch: int
    last_starch: int
    meat: int
    bread: int


def build_race_meals(race: RaceMealsInput) -> RaceMeals:
    start = datetime.combine(race.race_date, race.start_time or DEFAULT_START)
    long_race = _is_long(race)
    portions = _portions(race.weight_kg or DEFAULT_WEIGHT_KG, long_race)

    race_day = _race_day_meals(start, portions)
    eve = race.race_date - timedelta(days=1)
    meals = [*_eve_meals(eve, portions, night_start=start.time() < time(5, 0)), *race_day]
    if long_race:
        meals = [*_two_days_before_meals(eve - timedelta(days=1), portions), *meals]
    meals.sort(key=lambda meal: meal.at)

    days = []
    for day in sorted({meal.at.date() for meal in meals}):
        label, advice = _day_texts((race.race_date - day).days)
        days.append(MealDay(
            date=day,
            label=label,
            advice=advice,
            meals=tuple(meal for meal in meals if meal.at.date() == day),
        ))

    return RaceMeals(
        start=start,
        start_assumed=race.start_time is None,
        weight_assumed=not race.weight_kg,
        long_race=long_race,
        summary=_summary(start, meals),
        days=tuple(days),
        notes=_notes(long_race),
    )


def _is_long(race: RaceMealsInput) -> bool:
    if race.duration_minutes:
        return race.duration_minutes >= LONG_RACE_MINUTES
    return (race.km_effort or 0) >= _LONG_RACE_KM_EFFORT


def _portions(weight_kg: float, long_race: bool) -> _Portions:
    """Grammes par repas : féculents pesés crus, viande pesée crue."""

    def grams(per_kg: float, low: int, high: int) -> int:
        return min(max(round(weight_kg * per_kg / 10) * 10, low), high)

    return _Portions(
        starch=grams(1.7 if long_race else 1.2, 70, 160),
        last_starch=grams(1.4 if long_race else 1.1, 70, 130),
        meat=grams(1.8, 100, 160),
        bread=grams(1.2, 60, 120),
    )


def _two_days_before_meals(day: date, portions: _Portions) -> list[Meal]:
    return [
        _breakfast(day, time(8, 0), portions),
        Meal(
            at=datetime.combine(day, time(12, 30)),
            title="Pâtes bolognaise",
            foods=(
                f"{portions.starch} g de pâtes (poids cru)",
                f"{portions.meat} g de bœuf haché à 5 %",
                "Sauce tomate, un peu de fromage râpé",
                "1 fruit",
            ),
            tip="Fais revenir le bœuf, ajoute la sauce tomate, mélange aux pâtes.",
            swap="thon en boîte à la place du bœuf",
        ),
        _afternoon_snack(day),
        Meal(
            at=datetime.combine(day, time(19, 30)),
            title="Omelette et pommes de terre",
            foods=(
                "3 œufs",
                f"{portions.starch * 3} g de pommes de terre",
                "Haricots verts ou courgettes",
                "Pain, 1 yaourt",
            ),
            tip="Pommes de terre à l'eau ou à la poêle avec un filet d'huile, pas en frites.",
            swap="jambon blanc à la place des œufs",
        ),
    ]


def _eve_meals(day: date, portions: _Portions, *, night_start: bool) -> list[Meal]:
    meals = [
        _breakfast(day, time(8, 0), portions),
        Meal(
            at=datetime.combine(day, time(12, 30)),
            title="Pâtes au jambon",
            foods=(
                f"{portions.starch} g de pâtes (poids cru)",
                "2 tranches de jambon blanc",
                "Un filet d'huile d'olive, un peu de fromage râpé",
                "1 compote",
            ),
            tip="Sale l'eau de cuisson comme d'habitude.",
            swap="thon en boîte à la place du jambon",
        ),
        _afternoon_snack(day),
    ]
    if not night_start:
        meals.append(_chicken_rice(datetime.combine(day, time(19, 30)), portions.starch, portions))
    return meals


def _chicken_rice(at: datetime, starch: int, portions: _Portions, *, last_meal: bool = False) -> Meal:
    return Meal(
        at=at,
        title="Poulet, riz et carottes",
        foods=(
            f"{starch} g de riz blanc (poids cru)",
            f"{portions.meat} g de blanc de poulet",
            "1 ou 2 carottes bien cuites",
            "Un filet d'huile d'olive, du sel",
            "1 compote ou 1 banane",
        ),
        tip="Poulet coupé en morceaux, 8 à 10 min à la poêle, sans sauce à la crème.",
        swap="dinde ou poisson blanc à la place du poulet, pâtes à la place du riz",
        last_meal=last_meal,
    )


def _race_day_meals(start: datetime, portions: _Portions) -> list[Meal]:
    day = start.date()
    clock = start.time()
    meals: list[Meal] = []

    if clock < time(5, 0):
        # Départ de nuit : le dernier repas est le dîner de la veille.
        dinner = min(
            start - timedelta(hours=4),
            datetime.combine(day - timedelta(days=1), time(20, 0)),
        )
        meals.append(_chicken_rice(dinner, portions.last_starch, portions, last_meal=True))
        if start - dinner > timedelta(hours=5):
            meals.append(_light_snack(start - timedelta(hours=2, minutes=30)))
    elif clock < time(11, 30):
        hours = 2.5 if clock < time(7, 0) else 3
        meals.append(_race_breakfast(start - timedelta(hours=hours), portions))
    else:
        lunch = min(start - timedelta(hours=4), datetime.combine(day, time(12, 30)))
        if lunch.time() >= time(10, 0):
            meals.append(_small_breakfast(max(lunch - timedelta(hours=4), datetime.combine(day, time(7, 0)))))
        late = start - lunch >= timedelta(hours=5)
        meals.append(_race_pasta(lunch, portions, last_meal=not late))
        if late:
            meals.append(_late_meal(start - timedelta(hours=3), portions))

    meals.append(Meal(
        at=start - timedelta(hours=1),
        title="Le fruit d'avant départ",
        foods=(
            "1 banane bien mûre ou 1 compote",
            "Quelques gorgées d'eau avec une pincée de sel (pour 500 ml)",
        ),
        tip="Ensuite, plus rien de solide jusqu'au départ.",
    ))
    return meals


def _breakfast(day: date, at: time, portions: _Portions) -> Meal:
    return Meal(
        at=datetime.combine(day, at),
        title="Petit-déjeuner",
        foods=(
            f"{portions.bread} g de pain blanc, beurre et confiture",
            "1 yaourt",
            "1 banane",
            "Café ou thé comme d'habitude",
        ),
    )


def _afternoon_snack(day: date) -> Meal:
    return Meal(
        at=datetime.combine(day, time(16, 30)),
        title="Goûter",
        foods=("1 banane ou 1 compote", "2 tranches de pain avec du miel"),
    )


def _light_snack(at: datetime) -> Meal:
    return Meal(at=at, title="Encas", foods=("2 tranches de pain blanc avec du miel",))


def _small_breakfast(at: datetime) -> Meal:
    return Meal(
        at=at,
        title="Petit-déjeuner léger",
        foods=("2 tranches de pain blanc avec de la confiture", "Café ou thé comme d'habitude"),
    )


def _race_breakfast(at: datetime, portions: _Portions) -> Meal:
    return Meal(
        at=at,
        title="Petit-déjeuner de course",
        foods=(
            f"{portions.bread} g de pain blanc avec du miel ou de la confiture",
            "1 tranche de jambon blanc",
            "1 compote",
            "1 grand verre d'eau, café ou thé comme d'habitude",
        ),
        tip="Pas de jus d'orange ni de grand bol de lait : ils passent mal en courant.",
        swap="un bol de riz ou de pâtes si tu préfères le salé",
        last_meal=True,
    )


def _race_pasta(at: datetime, portions: _Portions, *, last_meal: bool) -> Meal:
    return Meal(
        at=at,
        title="Pâtes d'avant course",
        foods=(
            f"{portions.last_starch} g de pâtes blanches (poids cru)",
            "1 ou 2 tranches de jambon blanc",
            "Un petit filet d'huile d'olive, du sel",
            "1 compote",
        ),
        tip="Pâtes bien cuites, sans sauce grasse : elles se digèrent plus vite.",
        swap="riz blanc à la place des pâtes, poulet à la place du jambon",
        last_meal=last_meal,
    )


def _late_meal(at: datetime, portions: _Portions) -> Meal:
    return Meal(
        at=at,
        title="Repas léger",
        foods=(
            f"{portions.bread} g de pain blanc",
            "1 tranche de jambon blanc ou du miel",
            "1 compote",
        ),
        swap="un petit bol de riz blanc salé",
        last_meal=True,
    )


def _day_texts(days_before: int) -> tuple[str, str]:
    if days_before >= 2:
        return "Avant-veille", "Plus de féculents que d'habitude, dans des plats que tu connais."
    if days_before == 1:
        return "Veille", (
            "Féculents blancs et légumes cuits en petite quantité. "
            "Évite les crudités, les légumes secs, la friture et l'alcool."
        )
    return "Jour de la course", "Simple, peu gras, rien de nouveau. Bois par petites gorgées."


def _summary(start: datetime, meals: list[Meal]) -> str:
    last = next(meal for meal in meals if meal.last_meal)
    eve = " la veille" if last.at.date() < start.date() else ""
    return (
        f"Départ à {format_clock(start.time())} : dernier repas à "
        f"{format_clock(last.at.time())}{eve}, puis un fruit à "
        f"{format_clock((start - timedelta(hours=1)).time())}."
    )


def _notes(long_race: bool) -> tuple[str, ...]:
    notes = [
        "Mange à ta faim : les quantités sont des repères, pas un devoir.",
        "Teste le dernier repas avant une sortie longue, à la même distance du départ.",
        "Sale tes plats normalement, sans forcer. Si un médecin te demande de limiter le sel, suis son avis.",
    ]
    if not long_race:
        notes.insert(0, "Course courte : des portions normales suffisent, pas besoin de faire des réserves deux jours avant.")
    return tuple(notes)
