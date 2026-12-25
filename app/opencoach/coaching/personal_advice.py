"""Conseils personnalisés d'une séance.

La fiche de séance décrit ce qu'il faut faire ; ce module dit comment
le faire, pour cet athlète, ce jour-là : lien avec la prochaine course,
terrain à chercher, alimentation chiffrée, chaussures, météo, forme du
moment et allures de référence tirées de ses propres sorties.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date

from opencoach.coaching.recovery_heart_rate import RecoverySummary
from opencoach.coaching.endurance import (
    LONG_RUN_SECONDS,
    EnduranceSummary,
    long_run_advice,
)
from opencoach.coaching.recurring_pain import RecurringPain
from opencoach.coaching.weather_pace import weather_pace_message
from opencoach.planning.sessions.watch_guidance import PACE_GUIDED_SESSION_TYPES
from opencoach.models import TrainingSession


@dataclass(frozen=True, slots=True)
class PersonalAdvice:
    """Conseil affiché dans le bloc « Pour toi »."""

    category: str
    title: str
    message: str
    # À montrer dans la page même : malade, douleur, fatigue.
    alert: bool = False


@dataclass(frozen=True, slots=True)
class RaceSummary:
    name: str
    date: date
    priority: str
    distance_km: float | None = None
    elevation_gain_m: float | None = None
    target_time_minutes: int | None = None


@dataclass(frozen=True, slots=True)
class ShoeSummary:
    label: str
    category: str
    preferred: bool = False
    distance_km: float = 0.0
    warning_distance_km: float | None = None
    id: str = ""
    # Dernière sortie faite avec cette paire (pour les faire tourner).
    last_used_on: date | None = None


@dataclass(frozen=True, slots=True)
class CheckinSummary:
    date: date
    energy_rating: int
    pain_wellness_rating: int
    illness: bool = False


@dataclass(frozen=True, slots=True)
class WeatherSummary:
    min_temperature_c: float
    max_temperature_c: float
    max_precipitation_probability: float | None = None
    total_precipitation_mm: float = 0.0
    max_wind_kmh: float | None = None


@dataclass(frozen=True, slots=True)
class EasyPaceReference:
    """Allure de tes footings récents en endurance."""

    fastest_seconds_per_km: float
    slowest_seconds_per_km: float
    average_heart_rate: float | None
    activity_count: int


@dataclass(frozen=True, slots=True)
class StockedProduct:
    """Produit de course qu'il reste dans la réserve de l'athlète."""

    kind: str
    name: str
    carbohydrates_g: float
    servings: float
    caffeine_mg: float | None = None


@dataclass(frozen=True, slots=True)
class FuelNeeds:
    """Besoins d'une séance longue (bornes basse et haute)."""

    minutes: int
    carbs_g: tuple[int, int]
    fluids_l: tuple[float, float]
    sodium_mg: tuple[int, int]
    # Entraînement de l'estomac : glucides par heure visés aujourd'hui et le
    # jour de la course (None hors préparation d'une course longue).
    gut_training: tuple[int, int] | None = None


@dataclass(frozen=True, slots=True)
class AthleteAdviceContext:
    age_years: int | None = None
    weight_kg: float | None = None
    vma_kmh: float | None = None
    carbohydrates_per_hour: float | None = None
    fluids_per_hour: float | None = None
    sodium_per_hour: float | None = None
    next_race: RaceSummary | None = None
    shoes: tuple[ShoeSummary, ...] = ()
    latest_checkin: CheckinSummary | None = None
    fitness_ctl: float | None = None
    fatigue_atl: float | None = None
    easy_pace: EasyPaceReference | None = None
    weather: WeatherSummary | None = None
    endurance: EnduranceSummary | None = None
    # FC de récupération après l'effort (COROS), comparée à l'habitude.
    recovery_heart_rate: RecoverySummary | None = None
    stocked_products: tuple[StockedProduct, ...] = ()
    # Dernière récupération COROS (None si absente ou trop ancienne).
    coros_recovery_percent: float | None = None
    # Sorties d'au moins 1 h 50 des 10 dernières semaines : chacune habitue
    # un peu plus l'estomac à manger en courant.
    fueled_long_runs: int = 0
    # Gênes qui reviennent dans le Ressenti (trois semaines).
    recurring_pain: tuple[RecurringPain, ...] = ()
    # Paire choisie par l'athlète pour la séance (prime sur la proposition).
    chosen_shoe_id: str | None = None


UPHILL_TYPES = frozenset(
    {
        "uphill_strength",
        "uphill_strength_endurance",
        "uphill_threshold",
    }
)
_TRAIL_TYPES = UPHILL_TYPES | {"downhill_specificity", "race_specific"}
_QUALITY_TYPES = UPHILL_TYPES | {
    "threshold",
    "vo2max",
    "speed_development",
    "downhill_specificity",
}
_EASY_TYPES = frozenset({"aerobic_easy", "long_endurance", "recovery"})
STRENGTH_TYPES = frozenset({"strength_lower_body", "strength_core"})
NON_RUNNING_TYPES = STRENGTH_TYPES | {"rest", "supplementary"}

# Repères par défaut quand le profil ne précise pas les besoins.
_DEFAULT_CARBS_LONG = (60, 75)
_DEFAULT_CARBS_MEDIUM = (30, 45)
_DEFAULT_FLUIDS_ML = (500, 750)
_DEFAULT_SODIUM_MG = (400, 600)
_NUTRITION_MINIMUM_MINUTES = 75
# Une sortie facile brûle surtout des graisses : on ne mange qu'au-delà de 1 h 40.
_EASY_NUTRITION_MINIMUM_MINUTES = 100
_NO_FUEL_EASY_TYPES = frozenset({"aerobic_easy", "recovery", "return_to_running"})
# Séances faciles : jamais d'inversion « avec une plus facile ».
_GENTLE_TYPES = _NO_FUEL_EASY_TYPES

# Vitesse au sol en côte à 6-10 %, effort soutenu, en fraction de la VMA.
_UPHILL_SPEED_RATIO = (0.50, 0.65)


def build_personal_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    *,
    today: date,
) -> tuple[PersonalAdvice, ...]:
    """Construit les conseils personnalisés d'une séance planifiée."""

    if session.type == "rest":
        return ()

    builders = (
        _race_advice,
        _terrain_advice,
        _nutrition_advice,
        _shoe_advice,
        _weather_advice,
        _form_advice,
        _pace_advice,
        _endurance_advice,
        _recovery_heart_rate_advice,
        _recurring_pain_advice,
        _profile_advice,
    )
    advice: list[PersonalAdvice] = []
    for builder in builders:
        item = builder(session, context, today)
        if item is not None:
            advice.append(item)
    return tuple(advice)


# --- Lien avec la course ----------------------------------------------------


def _race_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    race = context.next_race
    if race is None or race.date < session.date:
        return None

    days = (race.date - session.date).days
    when = _format_delay(days)
    profile = _race_profile(race)
    goal = (
        "c'est ton objectif : la performance compte"
        if race.priority == "primary"
        else "course de préparation : l'objectif est de la finir "
        "en gardant de la marge, sans te mettre dans le rouge"
    )

    if days <= 7:
        message = (
            f"{race.name} {when}{profile}. Cette semaine, on garde "
            "de la fraîcheur : séance tenue sans forcer, sommeil et "
            f"hydratation en priorité ({goal})."
        )
    elif session.type == "long_endurance":
        message = (
            f"Cette sortie longue prépare {race.name}, {when}{profile}. "
            "Reproduis les conditions de course : terrain, matériel, "
            "ravitaillement et gestion des montées en marche active."
        )
        if race.priority == "primary" and race.target_time_minutes:
            message += (
                f" Visé : {_format_duration(race.target_time_minutes)} "
                f"le jour J — {goal}."
            )
        else:
            message += (
                f" {goal[0].upper()}{goal[1:]} ; le temps conseillé est "
                "dans le plan de course."
            )
    elif session.type in UPHILL_TYPES and race.elevation_gain_m:
        message = (
            f"Les {int(race.elevation_gain_m)} m de D+ de {race.name} "
            f"({when}) se gagnent ici : chaque montée travaille la "
            "poussée dont tu auras besoin dans les côtes de la course."
        )
    elif session.type == "downhill_specificity":
        message = (
            f"Les descentes de {race.name} ({when}) usent les cuisses : "
            "cette séance les prépare à encaisser les chocs."
        )
    elif session.type in STRENGTH_TYPES:
        message = (
            f"Le renforcement protège tes jambes pour {race.name} "
            f"({when}) : moins de fatigue musculaire en fin de course."
        )
    else:
        message = f"Prochaine course : {race.name}, {when}{profile}."

    return PersonalAdvice(
        category="race",
        title="Vers ta prochaine course",
        message=message,
    )


def _race_profile(race: RaceSummary) -> str:
    parts = []
    if race.distance_km:
        parts.append(f"{race.distance_km:g} km")
    if race.elevation_gain_m:
        parts.append(f"{int(race.elevation_gain_m)} m D+")
    return f" ({', '.join(parts)})" if parts else ""


def _format_delay(days: int) -> str:
    if days == 0:
        return "le jour même"
    if days == 1:
        return "demain"
    if days < 14:
        return f"dans {days} jours"
    return f"dans {round(days / 7)} semaines"


# --- Terrain ------------------------------------------------------------------


def _terrain_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    if session.type in UPHILL_TYPES:
        seconds = longest_work_seconds(session)
        vma = context.vma_kmh
        if seconds is None or not vma:
            return None
        low, high = climb_length_m(seconds, vma)
        return PersonalAdvice(
            category="terrain",
            title="La côte à chercher",
            message=(
                f"Pour des montées de {_format_seconds(seconds)}, il te faut "
                f"une côte régulière de {low} à "
                f"{high} m au moins, entre 6 et 10 %. "
                "Plus raide, passe en marche active rapide ; repère-la "
                "avant pour ne pas chercher pendant la séance."
            ),
        )

    if session.type == "downhill_specificity":
        heavy = context.weight_kg is not None and context.weight_kg >= 80
        message = (
            "Choisis une descente de 300 à 500 m, régulière et peu "
            "technique, que tu remontes en marchant."
        )
        if heavy:
            message += (
                f" À {context.weight_kg:g} kg, les chocs en descente sont "
                "importants : reste relâché et augmente la vitesse au fil "
                "des semaines, pas d'un coup."
            )
        return PersonalAdvice(
            category="terrain",
            title="La descente à chercher",
            message=message,
        )

    elevation = planned_elevation(session)
    if session.type == "long_endurance" and elevation:
        return PersonalAdvice(
            category="terrain",
            title="Parcours",
            message=(
                f"Prévois un parcours d'environ {int(elevation)} m de D+. "
                "Monte en marche active dès que la pente dépasse 10-12 % "
                "et garde la fréquence cardiaque en endurance : c'est "
                "exactement ce que tu feras en course."
            ),
        )
    return None


def climb_length_m(seconds: int, vma_kmh: float) -> tuple[int, int]:
    """Longueur de côte à chercher pour une montée de cette durée."""

    low, high = (
        _round_to(vma_kmh * ratio * seconds / 3.6, 10)
        for ratio in _UPHILL_SPEED_RATIO
    )
    return low, high


def longest_work_seconds(session: TrainingSession) -> int | None:
    prescription = session.prescription
    structure = (
        prescription.get("work_structure")
        if isinstance(prescription, dict)
        else None
    )
    intervals = structure.get("intervals") if isinstance(structure, dict) else None
    if not isinstance(intervals, list):
        return None
    longest: int | None = None
    for interval in intervals:
        if not isinstance(interval, dict):
            continue
        duration = interval.get("work_duration")
        if isinstance(duration, bool) or not isinstance(duration, (int, float)):
            continue
        unit = interval.get("work_unit")
        seconds = int(duration * 60 if unit in (None, "minutes") else duration)
        if seconds > 0 and (longest is None or seconds > longest):
            longest = seconds
    return longest


def planned_elevation(session: TrainingSession) -> float | None:
    if session.elevation_gain_m:
        return session.elevation_gain_m
    prescription = session.prescription
    blocks = prescription.get("blocks") if isinstance(prescription, dict) else None
    if not isinstance(blocks, list):
        return None
    total = sum(
        block.get("target_elevation_gain_meters") or 0
        for block in blocks
        if isinstance(block, dict)
        and isinstance(block.get("target_elevation_gain_meters"), (int, float))
    )
    return total or None


# --- Alimentation -------------------------------------------------------------


def no_fuel_minutes(session: TrainingSession) -> int:
    """Durée sous laquelle on ne mange pas : 1 h 15, ou 1 h 40 en endurance facile."""

    if session.type in _NO_FUEL_EASY_TYPES:
        return _EASY_NUTRITION_MINIMUM_MINUTES
    return _NUTRITION_MINIMUM_MINUTES


def fuel_needs(
    session: TrainingSession,
    context: AthleteAdviceContext,
) -> FuelNeeds | None:
    """Eau, glucides et sodium à prévoir ; rien sous 1 h 15."""

    minutes = session.duration_minutes or 0
    if (
        session.type in NON_RUNNING_TYPES
        or minutes < no_fuel_minutes(session)
    ):
        return None

    hours = minutes / 60
    # Les 30 premières minutes se font sur les réserves.
    fed_hours = max(hours - 0.5, 0.5)

    carbs = _range_or_default(
        context.carbohydrates_per_hour,
        _DEFAULT_CARBS_LONG if minutes >= 120 else _DEFAULT_CARBS_MEDIUM,
    )
    gut = gut_training_carbs(context) if minutes >= 120 else None
    if gut is not None:
        carbs = (gut[0] - 5, gut[0] + 5)
    fluids = _range_or_default(context.fluids_per_hour, _DEFAULT_FLUIDS_ML)
    sodium = _range_or_default(context.sodium_per_hour, _DEFAULT_SODIUM_MG)
    if context.weather is not None:
        water, salt = heat_extra(context.weather.max_temperature_c)
        low = max(300, fluids[0] + water[0])
        # Jamais une fourchette à l'envers (« 1,1 à 1,0 L ») par temps froid.
        fluids = (low, max(low, fluids[1] + water[1]))
        sodium = (sodium[0] + salt, sodium[1] + salt)

    return FuelNeeds(
        minutes=minutes,
        carbs_g=(_round_to(carbs[0] * fed_hours, 5), _round_to(carbs[1] * fed_hours, 5)),
        fluids_l=(fluids[0] * hours / 1000, fluids[1] * hours / 1000),
        sodium_mg=(_round_to(sodium[0] * hours, 50), _round_to(sodium[1] * hours, 50)),
        gut_training=gut,
    )


# Entraînement de l'estomac (Jeukendrup 2017, Costa 2017) : on part de
# 50 g/h et chaque longue sortie ajoute 8 g/h, jusqu'à la valeur de course.
# Une valeur notée par l'athlète est sa tolérance connue : gardée telle quelle.
GUT_START_CARBS = 50
GUT_STEP_CARBS = 8


def race_carbs_per_hour(context: AthleteAdviceContext) -> int | None:
    """Glucides par heure visés le jour de la prochaine course longue."""

    race = context.next_race
    if race is None or not race.distance_km:
        return None
    minutes = race.target_time_minutes or (
        (race.distance_km + (race.elevation_gain_m or 0) / 100) / 8 * 60
    )
    if minutes >= 240:
        return 80
    if minutes >= 150:
        return 70
    return None


def gut_training_carbs(context: AthleteAdviceContext) -> tuple[int, int] | None:
    """(aujourd'hui, jour de la course) en g/h, ou None."""

    if context.carbohydrates_per_hour:
        return None
    race = race_carbs_per_hour(context)
    if race is None:
        return None
    today = min(race, GUT_START_CARBS + GUT_STEP_CARBS * context.fueled_long_runs)
    return (int(round(today / 5) * 5), race)


def heat_extra(max_temperature_c: float) -> tuple[tuple[int, int], int]:
    """Eau (ml/h, bornes) et sodium (mg/h) à ajouter selon la chaleur prévue."""

    if max_temperature_c >= 28:
        return (300, 400), 300
    if max_temperature_c >= 24:
        return (200, 300), 200
    if max_temperature_c >= 18:
        return (100, 150), 100
    if max_temperature_c < 8:
        return (-150, -100), 0
    return (0, 0), 0


def _between(low: str, high: str) -> str:
    """« 60 à 75 », ou « 110 » quand les deux bornes sont les mêmes."""

    return low if low == high else f"{low} à {high}"


def _nutrition_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    needs = fuel_needs(session, context)
    if needs is None:
        return None
    minutes = needs.minutes
    gels = (
        max(1, math.floor(needs.carbs_g[0] / 25)),
        max(1, math.ceil(needs.carbs_g[1] / 25)),
    )

    message = (
        f"Sur {_format_duration(minutes)} : "
        f"{_between(*(str(value) for value in needs.carbs_g))} g "
        f"de glucides (environ {_between(*(str(value) for value in gels))} gels ou l'équivalent "
        f"en boisson), {_between(*(_format_liters(value) for value in needs.fluids_l))} L d'eau et "
        f"{_between(*(str(value) for value in needs.sodium_mg))} mg de sodium. "
        "Commence à manger dès 30-45 min, "
        "puis par petites prises toutes les 20-30 min."
    )
    if needs.gut_training is not None:
        today_g, race_g = needs.gut_training
        message += (
            f" Entraîne ton estomac : vise {today_g} g de glucides par heure "
            + (
                "aujourd'hui, comme le jour de la course."
                if today_g >= race_g
                else f"aujourd'hui, un peu plus à chaque sortie longue, jusqu'à {race_g} g/h le jour de la course."
            )
        )
    race = context.next_race
    if (
        minutes >= 120
        and race is not None
        and race.date >= session.date
    ):
        message += (
            f" Teste exactement ce que tu prendras sur {race.name} : "
            "on ne change rien le jour de la course."
        )
    if not any(
        value
        for value in (
            context.carbohydrates_per_hour,
            context.fluids_per_hour,
            context.sodium_per_hour,
        )
    ):
        message += (
            " Repères par défaut : note ce qui te réussit dans la page "
            "Nutrition pour des quantités sur mesure."
        )
    return PersonalAdvice(
        category="nutrition",
        title="À emporter",
        message=message,
    )


def _range_or_default(
    value: float | None,
    default: tuple[int, int],
) -> tuple[float, float]:
    if value:
        return (value, value)
    return default


# --- Chaussures ---------------------------------------------------------------


def suggested_shoe(
    session: TrainingSession,
    context: AthleteAdviceContext,
) -> ShoeSummary | None:
    """Paire à prendre : celle choisie par l'athlète, sinon celle proposée par le coach."""

    if session.type in NON_RUNNING_TYPES:
        return None
    chosen = next((shoe for shoe in context.shoes if shoe.id and shoe.id == context.chosen_shoe_id), None)
    if chosen is not None:
        return chosen
    return proposed_shoe(session, context.shoes)


def proposed_shoe(session: TrainingSession, shoes: tuple[ShoeSummary, ...]) -> ShoeSummary | None:
    """Route ou trail selon la séance, jamais une paire usée s'il en reste une autre.

    Séance clé (qualité, spécifique) : la paire préférée. Sinon la moins portée
    récemment, pour faire tourner les paires : chacune s'use moins vite.
    """

    if session.type in NON_RUNNING_TYPES:
        return None
    category = "trail" if wants_trail(session) else "road"
    candidates = [shoe for shoe in shoes if shoe.category == category]
    fresh = [shoe for shoe in candidates if not shoe_is_worn(shoe)] or candidates
    if not fresh:
        return None
    if session.type in _QUALITY_TYPES or session.type == "race_specific":
        return min(fresh, key=lambda shoe: (not shoe.preferred, shoe.distance_km))
    return min(
        fresh,
        key=lambda shoe: (shoe.last_used_on or date.min, not shoe.preferred, shoe.distance_km),
    )


def shoe_reason(session: TrainingSession, shoe: ShoeSummary, context: AthleteAdviceContext) -> str:
    """Pourquoi cette paire, en une phrase."""

    if shoe.id and shoe.id == context.chosen_shoe_id:
        return "Tu l'as choisie pour cette séance."
    terrain = "accroche pour les sentiers" if shoe.category == "trail" else "amorti pour la route"
    same = [item for item in context.shoes if item.category == shoe.category]
    if len(same) < 2:
        return f"{terrain[0].upper()}{terrain[1:]}."
    if session.type in _QUALITY_TYPES or session.type == "race_specific":
        return f"{terrain[0].upper()}{terrain[1:]}, ta paire préférée pour les séances clés."
    return f"{terrain[0].upper()}{terrain[1:]}, la moins portée ces derniers jours : faire tourner tes paires les fait durer."


def wants_trail(session: TrainingSession) -> bool:
    return (
        session.type in _TRAIL_TYPES
        or session.sport_type in {"TrailRun", "Trail"}
        or bool(planned_elevation(session))
    )


def shoe_is_worn(shoe: ShoeSummary) -> bool:
    return bool(
        shoe.warning_distance_km
        and shoe.distance_km >= shoe.warning_distance_km
    )


def _shoe_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    shoe = suggested_shoe(session, context)
    if shoe is None:
        return None

    message = f"{shoe.label} : {shoe_reason(session, shoe, context)}"
    if shoe_is_worn(shoe):
        message += (
            f" Elle a déjà {int(shoe.distance_km)} km : vérifie l'usure "
            "de la semelle et de l'amorti."
        )
    return PersonalAdvice(
        category="equipment",
        title="Chaussures",
        message=message,
    )


# --- Météo --------------------------------------------------------------------


def is_rainy(weather: WeatherSummary) -> bool:
    return (
        weather.max_precipitation_probability is not None
        and weather.max_precipitation_probability >= 60
    ) or weather.total_precipitation_mm >= 2


def _weather_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    weather = context.weather
    if weather is None or session.type in NON_RUNNING_TYPES:
        return None

    notes: list[str] = []
    if weather.min_temperature_c <= 0:
        notes.append(
            f"Jusqu'à {weather.min_temperature_c:.0f} °C : couches fines, "
            "gants et bonnet, départ très progressif ; attention au "
            "verglas dans les descentes"
        )
    elif weather.min_temperature_c <= 5:
        # Les sorties faciles n'ont pas d'échauffement : on part doucement.
        start = (
            "pars tout doucement les premières minutes"
            if session.type in _NO_FUEL_EASY_TYPES
            else "allonge un peu l'échauffement"
        )
        notes.append(
            f"Frais ({weather.min_temperature_c:.0f} à "
            f"{weather.max_temperature_c:.0f} °C) : couvre les extrémités "
            f"et {start}"
        )
    if weather.max_temperature_c >= 25:
        notes.append(
            f"Jusqu'à {weather.max_temperature_c:.0f} °C : pars tôt le "
            "matin, bois plus et ralentis si la fréquence cardiaque dérive"
        )
    if is_rainy(weather):
        trail = session.type in _TRAIL_TYPES or bool(planned_elevation(session))
        notes.append(
            "Pluie annoncée : veste légère, et prudence dans les "
            "descentes et sur les racines mouillées"
            if trail
            else "Pluie annoncée : veste légère, et attention aux "
            "marquages et feuilles glissantes"
        )
    if weather.max_wind_kmh is not None and weather.max_wind_kmh >= 40:
        notes.append(
            f"Vent jusqu'à {weather.max_wind_kmh:.0f} km/h : pars face au "
            "vent pour rentrer vent dans le dos"
        )
    if not notes:
        return None
    return PersonalAdvice(
        category="weather",
        title="Météo",
        message=". ".join(notes) + ".",
    )


# --- Forme du moment ----------------------------------------------------------


def _form_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    # La forme du jour n'a de sens que pour une séance imminente.
    if not 0 <= (session.date - today).days <= 1:
        return None

    checkin = context.latest_checkin
    if checkin is not None and (today - checkin.date).days > 1:
        checkin = None

    tired = checkin is not None and (
        checkin.energy_rating <= 2 or checkin.illness
    )
    sore = checkin is not None and checkin.pain_wellness_rating <= 2
    overloaded = (
        context.fitness_ctl is not None
        and context.fatigue_atl is not None
        and context.fatigue_atl - context.fitness_ctl >= 15
    )

    if checkin is not None and checkin.illness:
        return PersonalAdvice(
            category="form",
            title="Ta forme",
            message=(
                "Tu as signalé être malade : annule la séance ou "
                "inverse-la avec une plus facile. On reprend quand ça va mieux."
            ),
            alert=True,
        )

    # Séance facile : il n'existe pas plus facile. Une fatigue de charge seule
    # ne la remet pas en cause, elle aide à récupérer ; sinon, annuler reste
    # possible, jamais « inverser avec une plus facile ».
    if session.type in _GENTLE_TYPES and (tired or sore or overloaded):
        if not tired and not sore:
            return PersonalAdvice(
                category="form",
                title="Ta forme",
                message=(
                    "Ta fatigue récente dépasse ta forme de fond : cette "
                    "séance facile est justement ce qu'il faut. Reste "
                    "vraiment à l'aise, sans regarder l'allure."
                ),
            )
        reason = "Tu as signalé une douleur" if sore else "Tu as signalé peu d'énergie"
        return PersonalAdvice(
            category="form",
            title="Ta forme",
            message=(
                f"{reason} : garde-la très facile, ou annule-la si ça "
                "ne passe pas dès les premières minutes."
            ),
            alert=True,
        )

    # Charge seule en alerte, mais la montre et le ressenti disent que le corps
    # l'encaisse : même lecture que le briefing du jour, pas d'alerte.
    if overloaded and not tired and not sore and _absorbs_load(context, checkin):
        return PersonalAdvice(
            category="form",
            title="Ta forme",
            message=(
                "Ta charge récente est élevée, c'est voulu, et ton corps "
                "l'encaisse bien : garde la séance prévue."
            ),
        )

    if tired or sore or overloaded:
        reason = (
            "Tu as signalé une douleur"
            if sore
            else "Tu as signalé peu d'énergie"
            if tired
            else "Ta fatigue récente dépasse nettement ta forme de fond"
        )
        return PersonalAdvice(
            category="form",
            title="Ta forme",
            message=(
                f"{reason} : inverse la séance avec une plus facile, "
                "ou annule-la."
            ),
            alert=True,
        )

    fresh = (
        checkin is not None
        and checkin.energy_rating >= 4
        and checkin.pain_wellness_rating >= 4
        and not overloaded
    )
    if fresh and session.type in _QUALITY_TYPES:
        return PersonalAdvice(
            category="form",
            title="Ta forme",
            message=(
                "Tu es frais : vise le haut de la fourchette d'effort, "
                "tant que la dernière répétition reste aussi propre "
                "que la première."
            ),
        )
    return None


def _absorbs_load(context: AthleteAdviceContext, checkin) -> bool:
    if context.coros_recovery_percent is not None and context.coros_recovery_percent < 70:
        return False
    if checkin is not None and (checkin.energy_rating < 4 or checkin.pain_wellness_rating < 4):
        return False
    return context.coros_recovery_percent is not None or checkin is not None


# --- Allures de référence -----------------------------------------------------


def _pace_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    reference = context.easy_pace
    if reference is None or session.type not in _EASY_TYPES:
        return None

    pace = (
        f"{_format_pace(reference.fastest_seconds_per_km)} à "
        f"{_format_pace(reference.slowest_seconds_per_km)}/km"
    )
    heart_rate = (
        f" autour de {round(reference.average_heart_rate)} bpm"
        if reference.average_heart_rate
        else ""
    )
    message = (
        f"Tes {reference.activity_count} dernières sorties faciles sur route : "
        f"{pace}{heart_rate}. "
    )
    if session.type == "long_endurance" and planned_elevation(session):
        message += (
            "Avec du D+, l'allure n'est plus un repère : fie-toi à la "
            "fréquence cardiaque et à l'aisance respiratoire."
        )
    elif session.type == "recovery":
        message += "Aujourd'hui, cours nettement plus lentement que ça."
    else:
        message += (
            "C'est ton allure d'endurance réelle : si la fréquence "
            "cardiaque monte au-dessus de la zone, ralentis."
        )
    return PersonalAdvice(
        category="pace",
        title="Ton allure",
        message=message,
    )


def work_pace_range(session: TrainingSession) -> tuple[float, float] | None:
    """Fourchette d'allure (s/km) du travail prescrit, lue dans la prescription."""

    return prescription_pace_range(session.prescription or {})


def prescription_pace_range(prescription: dict) -> tuple[float, float] | None:
    intensity = prescription.get("intensity")
    targets = intensity.get("targets") if isinstance(intensity, dict) else None
    for target in targets or ():
        if not isinstance(target, dict):
            continue
        fastest = target.get("pace_fastest_seconds_per_km")
        slowest = target.get("pace_slowest_seconds_per_km")
        if fastest and slowest:
            return float(fastest), float(slowest)
    return None


def _weather_pace_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    weather = context.weather
    if (
        weather is None
        or session.type not in PACE_GUIDED_SESSION_TYPES
        or not 0 <= (session.date - today).days <= 2
    ):
        return None
    paces = work_pace_range(session)
    if paces is None:
        return None
    message = weather_pace_message(
        fastest=paces[0],
        slowest=paces[1],
        min_temperature_c=weather.min_temperature_c,
        max_temperature_c=weather.max_temperature_c,
        max_wind_kmh=weather.max_wind_kmh,
    )
    if message is None:
        return None
    return PersonalAdvice(category="pace", title="Ton allure du jour", message=message)


# --- Profil -------------------------------------------------------------------


def _endurance_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    if (
        context.endurance is None
        or session.type != "long_endurance"
        or session.duration_minutes * 60 < LONG_RUN_SECONDS
    ):
        return None
    return PersonalAdvice(
        category="endurance",
        title="Tenir la durée",
        message=long_run_advice(context.endurance),
    )


def _recovery_heart_rate_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    summary = context.recovery_heart_rate
    if (
        summary is None
        or summary.trend != "slower"
        or not 0 <= (session.date - today).days <= 1
    ):
        return None
    return PersonalAdvice(
        category="recovery",
        title="Après l'effort",
        message=summary.message,
    )


def _recurring_pain_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    if not context.recurring_pain or session.type in NON_RUNNING_TYPES or not 0 <= (session.date - today).days <= 1:
        return None
    return PersonalAdvice(
        category="pain",
        title="Une gêne qui revient",
        message=context.recurring_pain[0].message,
    )


def _profile_advice(
    session: TrainingSession,
    context: AthleteAdviceContext,
    today: date,
) -> PersonalAdvice | None:
    age = context.age_years
    if age is None or age < 40:
        return None
    if session.type in STRENGTH_TYPES:
        return PersonalAdvice(
            category="profile",
            title="Après 40 ans",
            message=(
                "La force musculaire baisse naturellement avec l'âge : "
                "ces séances courtes entretiennent la puissance et "
                "protègent tendons et articulations. Elles comptent "
                "autant que les sorties."
            ),
        )
    if session.type in _QUALITY_TYPES:
        return PersonalAdvice(
            category="profile",
            title="Après 40 ans",
            message=(
                "La récupération prend un peu plus de temps : garde un "
                "vrai jour facile ou de repos après cette séance, "
                "et soigne le sommeil."
            ),
        )
    return None


# --- Formatage ----------------------------------------------------------------


def _round_to(value: float, step: int) -> int:
    return int(round(value / step) * step)


def _format_seconds(seconds: int) -> str:
    if seconds % 60 == 0:
        return f"{seconds // 60} min"
    if seconds < 60:
        return f"{seconds} s"
    return f"{seconds // 60} min {seconds % 60:02d}"


def _format_duration(minutes: int) -> str:
    hours, rest = divmod(int(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


def _format_liters(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def _format_pace(seconds_per_km: float) -> str:
    total = int(round(seconds_per_km))
    return f"{total // 60}:{total % 60:02d}"
