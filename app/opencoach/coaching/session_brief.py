"""L'essentiel d'une séance, pour la section « Entraînement prévu ».

La fiche complète (``session_guidance``) et les conseils « Pour toi »
(``personal_advice``) disent tout ; ce module en tire ce qui se lit d'un
coup d'œil : le repère à suivre à chaque étape, une seule consigne à
retenir, les cases « Avant de partir » et les prises d'une sortie longue.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, replace

from opencoach.coaching.personal_advice import (
    NON_RUNNING_TYPES,
    UPHILL_TYPES,
    AthleteAdviceContext,
    PersonalAdvice,
    RaceSummary,
    StockedProduct,
    climb_length_m,
    fuel_needs,
    is_rainy,
    longest_work_seconds,
    no_fuel_minutes,
    planned_elevation,
    shoe_is_worn,
    suggested_shoe,
)
from opencoach.coaching.session_guidance import SessionGuidance, SessionGuidanceStep
from opencoach.models import TrainingSession
from opencoach.planning.sessions.generators.deterministic import long_run_variant_in
from opencoach.planning.sessions.watch_guidance import (
    FEEL_GUIDED_SESSION_TYPES,
    PACE_GUIDED_SESSION_TYPES,
)


@dataclass(frozen=True, slots=True)
class BriefTile:
    """Une case « Avant de partir » ; ``text`` est la version complète."""

    category: str
    title: str
    detail: str
    text: str


@dataclass(frozen=True, slots=True)
class SessionBrief:
    key_title: str | None = None
    key_detail: str | None = None
    # La consigne vient de ta forme du jour, pas du type de séance.
    key_alert: bool = False
    tiles: tuple[BriefTile, ...] = ()
    # Prises, en minutes depuis le départ.
    fuel_minutes: tuple[int, ...] = ()


_KEY_ADVICE = {
    "aerobic_easy": (
        "Reste facile jusqu'au bout.",
        "Ralentis dans les montées, et ne finis pas en accélérant.",
    ),
    "recovery": (
        "Plus lentement que d'habitude.",
        "Cette sortie sert à récupérer, pas à progresser.",
    ),
    "long_endurance": (
        "Pars en retenue.",
        "C'est la deuxième moitié qui compte.",
    ),
    "aerobic_endurance": (
        "Garde de la marge.",
        "Tu dois pouvoir dire une phrase courte jusqu'au dernier bloc.",
    ),
    "tempo": (
        "Garde de la marge.",
        "L'effort est soutenu, jamais à bloc.",
    ),
    "threshold": (
        "Le premier bloc doit te sembler facile.",
        "Si tu pars trop vite, tu ne tiendras pas le dernier.",
    ),
    "vo2max": (
        "La première répétition n'est pas la plus rapide.",
        "Vise le même chrono du début à la fin.",
    ),
    "speed_development": (
        "Vite, mais en souplesse.",
        "Arrête les répétitions si ta foulée se dégrade.",
    ),
    "uphill_strength": (
        "La même foulée du début à la fin.",
        "Si c'est trop raide pour courir, marche vite.",
    ),
    "uphill_strength_endurance": (
        "Pars prudemment.",
        "La dernière montée doit être aussi bonne que la première.",
    ),
    "uphill_threshold": (
        "Oublie l'allure.",
        "Fie-toi à la FC et à ton souffle ; ralentis si l'effort devient maximal.",
    ),
    "downhill_specificity": (
        "Regarde loin, fais des pas courts.",
        "Ne freine pas en te penchant en arrière.",
    ),
    "pre_race_activation": (
        "N'en rajoute pas.",
        "Aujourd'hui, la fraîcheur compte plus que tout.",
    ),
    "race_specific": (
        "Cours comme le jour J.",
        "Même effort, même matériel, même ravitaillement.",
    ),
    "strength_lower_body": (
        "Le geste avant la charge.",
        "Arrête-toi avant de ne plus pouvoir.",
    ),
    "strength_core": (
        "Le geste avant la durée.",
        "Arrête la série dès que la position se relâche.",
    ),
}

_FLAT_TERRAIN = {
    "aerobic_easy": ("Terrain facile", "Peu de dénivelé"),
    "recovery": ("Terrain facile", "Plat et souple si possible"),
    "aerobic_endurance": ("Terrain roulant", "Sans feu ni carrefour"),
    "tempo": ("Terrain roulant", "Sans feu ni carrefour"),
    "threshold": ("Terrain plat", "Sans feu ni carrefour"),
    "vo2max": ("Piste ou route plate", "Sans feu ni carrefour"),
    "speed_development": ("Piste ou route plate", "Surface sûre et régulière"),
    "pre_race_activation": ("Terrain facile", "Peu de dénivelé"),
}


# --- Étapes -----------------------------------------------------------------


_FINISH_TITLE = "Fin progressive"
_RACE_FINISH_TITLE = "Fin à l'effort du jour J"


def step_guide(session_type: str, phase: str, step_title: str = "", *, paced: bool | None = None) -> str:
    """Repère principal d'une étape : celui que suit la montre."""

    # La montre reste à la FC, mais elle ne change pas sur cette fin : c'est
    # l'allure qui dit combien accélérer.
    if step_title == _FINISH_TITLE:
        return "pace"
    if phase == "main":
        if paced if paced is not None else session_type in PACE_GUIDED_SESSION_TYPES:
            return "pace"
        if session_type in FEEL_GUIDED_SESSION_TYPES or session_type in NON_RUNNING_TYPES:
            return "rpe"
    return "heart_rate"


def step_cue(session: TrainingSession, step: SessionGuidanceStep, phase: str) -> str | None:
    """Une ligne sous le repère ; le détail reste dans le panneau de l'étape."""

    if phase == "warmup":
        return (
            "En aisance, puis quelques accélérations"
            if "accélération" in step.description.lower()
            else None
        )
    if phase != "main":
        return None
    if session.type in {"aerobic_easy", "recovery"}:
        return "Tu dois pouvoir parler en phrases"
    if step.title == _FINISH_TITLE:
        return "Un peu plus vite, sans forcer"
    if step.title == _RACE_FINISH_TITLE:
        return "L'effort que tu tiendras en course"
    if session.type == "long_endurance":
        variant = long_run_variant_in(step.description)
        if variant and not _FINISH.search(variant):
            return variant.rstrip(".")
        if planned_elevation(session):
            return "Marche active dès que ça dépasse 10 à 12 %"
    return None


_FINISH = re.compile(
    r"(?:Fin progressive : )?(\d+) dernières min (?:en|à) (endurance active|l'effort du jour J)"
)
_FINISH_TARGET = re.compile(
    r"\s*Cible de ces minutes : (?:(\d+)–(\d+) bpm)?(?:, )?(?:(\d+):(\d\d)–(\d+):(\d\d) /km)?\.?"
)


def split_long_run_finish(
    session: TrainingSession,
    steps: tuple[SessionGuidanceStep, ...],
) -> tuple[SessionGuidanceStep, ...]:
    """Fin de sortie longue plus rapide : une étape à part, avec ses cibles.

    Affichage seulement : la montre reçoit toujours un effort continu.
    """

    if session.type != "long_endurance" or len(steps) != 1:
        return steps
    step = steps[0]
    finish = _FINISH.search(step.description)
    if finish is None or not step.duration_minutes:
        return steps
    minutes = int(finish.group(1))
    if minutes >= step.duration_minutes:
        return steps

    found = _FINISH_TARGET.search(step.description)
    targets = []
    if found and found.group(1):
        heart_rate = next((t for t in step.intensity_targets if t.reference == "heart_rate"), None)
        if heart_rate:
            targets.append(replace(
                heart_rate, minimum=float(found.group(1)), maximum=float(found.group(2))
            ))
    if found and found.group(3):
        vma = next((t for t in step.intensity_targets if t.pace_fastest_seconds_per_km), None)
        if vma:
            fast = int(found.group(3)) * 60 + int(found.group(4))
            slow = int(found.group(5)) * 60 + int(found.group(6))
            ratio = vma.maximum * vma.pace_fastest_seconds_per_km
            targets.append(replace(
                vma,
                minimum=round(ratio / slow),
                maximum=round(ratio / fast),
                speed_min_kmh=round(3600 / slow, 1),
                speed_max_kmh=round(3600 / fast, 1),
                pace_fastest_seconds_per_km=float(fast),
                pace_slowest_seconds_per_km=float(slow),
            ))

    race_effort = finish.group(2).startswith("l'effort")
    # La fin a son étape : elle ne reste pas dans le texte du bloc principal.
    rest = _FINISH_TARGET.sub("", step.description)
    rest = re.sub(r"\s*" + re.escape(finish.group(0)) + r"\.?", "", rest).strip()
    return (
        replace(step, description=rest, duration_minutes=step.duration_minutes - minutes),
        SessionGuidanceStep(
            title=_RACE_FINISH_TITLE if race_effort else _FINISH_TITLE,
            description=(
                "Termine à l'effort que tu tiendras le jour de la course."
                if race_effort
                else "Termine un peu plus vite, en endurance active : "
                "tu dois encore pouvoir dire une phrase courte."
            ),
            duration_minutes=minutes,
            intensity_targets=tuple(targets),
        ),
    )


# --- Prises -----------------------------------------------------------------

_FIRST_INTAKE = 30
_USUAL_INTERVAL = 25
_UNITS = {
    "gel": ("gel", "gels"),
    "compote": ("compote", "compotes"),
    "bar": ("barre", "barres"),
    "chew": ("sachet de gommes", "sachets de gommes"),
    "other": ("portion", "portions"),
}
_SLOW_KINDS = ("compote", "bar", "chew", "other")


def pick_products(
    products: tuple[StockedProduct, ...],
    *,
    carbs_g: float,
    max_intakes: int,
) -> list[tuple[StockedProduct, int]]:
    """Deux produits de la réserve au plus, en alternant, sans dépasser le stock."""

    usable = [item for item in products if item.kind in _UNITS and item.carbohydrates_g > 0]
    # La caféine se garde pour la course quand il y a autre chose.
    usable.sort(key=lambda item: (bool(item.caffeine_mg), -item.servings, item.name))
    slow = next((item for kind in _SLOW_KINDS for item in usable if item.kind == kind), None)
    gel = next((item for item in usable if item.kind == "gel"), None)
    pool = [item for item in (slow, gel) if item is not None]

    counts = [0] * len(pool)
    carbs = 0.0
    while carbs < carbs_g and sum(counts) < max_intakes:
        left = [index for index, item in enumerate(pool) if counts[index] + 1 <= item.servings]
        if not left:
            break
        index = min(left, key=lambda candidate: (counts[candidate], candidate))
        counts[index] += 1
        carbs += pool[index].carbohydrates_g
    return [(item, count) for item, count in zip(pool, counts, strict=True) if count]


def intake_minutes(duration: int, count: int | None = None) -> tuple[int, ...]:
    """Minutes des prises : dès 30 min, puis régulièrement jusqu'à 10 min de la fin."""

    last = duration - 10
    if count is None:
        return tuple(range(_FIRST_INTAKE, last + 1, _USUAL_INTERVAL))
    if count <= 1:
        return (min(45, last),)
    step = int((last - _FIRST_INTAKE) / (count - 1) // 5 * 5)
    step = max(10, min(40, step))
    return tuple(_FIRST_INTAKE + index * step for index in range(count))


def _liters(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def _fuel_tile(
    session: TrainingSession,
    context: AthleteAdviceContext,
    advice: dict[str, PersonalAdvice],
) -> tuple[BriefTile, tuple[int, ...]]:
    needs = fuel_needs(session, context)
    if needs is None:
        hot = context.weather is not None and context.weather.max_temperature_c >= 22
        easy = no_fuel_minutes(session) > 75
        limit = "1 h 40" if easy else "1 h 15"
        limit_label = f"Séance de moins de {limit}"
        return BriefTile(
            category="nutrition",
            title="De l'eau suffit",
            detail="Prends une flasque, il fait chaud" if hot else limit_label,
            text=(
                f"Sous {limit}, tes réserves suffisent : bois avant de partir et "
                "selon ta soif, sans rien manger pendant la séance."
                + (
                    " En endurance facile, ton corps puise surtout dans ses graisses."
                    if easy
                    else ""
                )
            ),
        ), ()

    carbs = sum(needs.carbs_g) / 2
    water = f"{_liters(sum(needs.fluids_l) / 2)} L d'eau"
    most = max(1, (needs.minutes - 10 - _FIRST_INTAKE) // 20 + 1)
    picked = pick_products(context.stocked_products, carbs_g=carbs, max_intakes=most)
    count = sum(number for _, number in picked)
    minutes = intake_minutes(needs.minutes, count or None)
    text = advice["nutrition"].message if "nutrition" in advice else ""
    detail = f"Environ {round(carbs / 5) * 5} g de glucides"
    if picked:
        detail = " et ".join(
            f"{number} {_UNITS[item.kind][number > 1]}" for item, number in picked
        ) + " de ta réserve"
        names = ", ".join(f"{number} × {item.name}" for item, number in picked)
        given = sum(item.carbohydrates_g * number for item, number in picked)
        text = f"{text}\n\nDans ta réserve : {names}, soit {round(given)} g de glucides."
        if carbs - given >= 20:
            text += (
                f" Il manque environ {round((carbs - given) / 5) * 5} g : "
                "complète avec de la boisson ou un autre produit."
            )
    intakes = f"{len(minutes)} prise{'s' if len(minutes) > 1 else ''}"
    return BriefTile(
        category="nutrition", title=f"{water}, {intakes}", detail=detail, text=text.strip(),
    ), minutes


# --- Autres cases -------------------------------------------------------------


def _shoe_tile(session, context, advice) -> BriefTile | None:
    shoe = suggested_shoe(session, context)
    if shoe is None or "equipment" not in advice:
        return None
    if shoe_is_worn(shoe):
        detail = f"{int(shoe.distance_km)} km : vérifie l'usure"
    elif shoe.id and shoe.id == context.chosen_shoe_id:
        detail = "Choisie par toi"
    else:
        detail = (
            "Accroche pour les sentiers" if shoe.category == "trail" else "Amorti pour la route"
        )
    return BriefTile("equipment", shoe.label, detail, advice["equipment"].message)


def _weather_tile(session, context, advice) -> BriefTile | None:
    weather = context.weather
    if weather is None:
        return None
    low, high = round(weather.min_temperature_c), round(weather.max_temperature_c)
    rainy = is_rainy(weather)
    tips = []
    if weather.min_temperature_c <= 0:
        tips.append("gants et bonnet, gare au verglas")
    elif weather.min_temperature_c <= 5:
        tips.append("couvre mains et oreilles")
    if weather.max_temperature_c >= 25:
        tips.append("pars tôt et bois plus")
    if rainy:
        tips.append("veste légère")
    if not tips and weather.max_wind_kmh is not None and weather.max_wind_kmh >= 40:
        tips.append("pars face au vent")
    detail = ", ".join(tips[:2]) or "rien à prévoir de spécial"
    temperatures = f"{low} °C" if low == high else f"{low} à {high} °C"
    return BriefTile(
        category="weather",
        title=f"{temperatures}{', pluie' if rainy else ''}",
        detail=detail[0].upper() + detail[1:],
        text=(
            advice["weather"].message
            if "weather" in advice
            else "Aucune précaution particulière ce jour-là."
        ),
    )


def _terrain_tile(session, context, advice, guidance) -> BriefTile | None:
    text = guidance.terrain_recommendation
    if "terrain" in advice:
        text = f"{advice['terrain'].message}\n\n{text}"
    seconds = longest_work_seconds(session)
    elevation = planned_elevation(session)
    if session.type in UPHILL_TYPES:
        if seconds and context.vma_kmh:
            low, high = climb_length_m(seconds, context.vma_kmh)
            return BriefTile("terrain", f"Côte de {low} à {high} m", "Régulière, entre 6 et 10 %", text)
        return BriefTile("terrain", "Une côte régulière", "Repère-la avant de partir", text)
    if session.type == "downhill_specificity":
        return BriefTile("terrain", "Descente de 300 à 500 m", "Régulière et peu technique", text)
    if elevation:
        return BriefTile("terrain", f"{int(elevation)} m de D+", "Choisis un parcours vallonné", text)
    if session.type in _FLAT_TERRAIN:
        title, detail = _FLAT_TERRAIN[session.type]
        return BriefTile("terrain", title, detail, text)
    return None


def _night_rehearsal(session: TrainingSession, race: RaceSummary) -> tuple[str, str] | None:
    """Sortie longue dans la fenêtre d'essai d'une course de nuit : la faire en partie de nuit."""

    from opencoach.planning.race_timing import night_session_note

    duration = race.target_time_minutes or round(((race.distance_km or 0) + (race.elevation_gain_m or 0) / 100) * 6)
    if not duration:
        return None
    return night_session_note(
        race_name=race.name,
        race_date=race.date,
        start_time=race.start_time,
        duration_minutes=duration,
        session_date=session.date,
    )


def build_session_brief(
    session: TrainingSession,
    guidance: SessionGuidance,
    advice: tuple[PersonalAdvice, ...],
    context: AthleteAdviceContext,
) -> SessionBrief:
    """Essentiel d'une séance encore à faire."""

    by_category = {item.category: item for item in advice}
    alert = next((item for item in advice if item.alert), None)
    title, detail = _KEY_ADVICE.get(session.type, (None, None))
    if alert is not None:
        title, detail = alert.title, alert.message
    elif session.type == "long_endurance" and context.next_race is not None:
        night = _night_rehearsal(session, context.next_race)
        if night is not None:
            title, detail = night

    if session.type in NON_RUNNING_TYPES:
        return SessionBrief(key_title=title, key_detail=detail, key_alert=alert is not None)

    fuel, minutes = _fuel_tile(session, context, by_category)
    tiles = [
        fuel,
        _shoe_tile(session, context, by_category),
        _weather_tile(session, context, by_category),
        _terrain_tile(session, context, by_category, guidance),
    ]
    return SessionBrief(
        key_title=title,
        key_detail=detail,
        key_alert=alert is not None,
        tiles=tuple(tile for tile in tiles if tile is not None),
        fuel_minutes=minutes,
    )
