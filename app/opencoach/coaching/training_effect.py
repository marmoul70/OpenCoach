"""Effet de la séance mesuré par la montre (COROS).

Le résumé COROS d'une sortie donne l'effet aérobie et l'effet anaérobie
(échelle de 0 à 5 : 1 léger, 2 entretien, 3 progrès, 4 fort progrès,
5 surcharge) et l'objectif travaillé (« Base », « Threshold »…). On les
compare à ce que la séance prévue devait faire travailler : une sortie
facile trop dure, ou un fractionné trop mou, se voit ici.

Règles pures et déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from opencoach.coaching.athlete_feel import _text

_AEROBIC = re.compile(r"Aerobic TE\s*:\s*([\d.,]+)", re.IGNORECASE)
_ANAEROBIC = re.compile(r"Anaerobic TE\s*:\s*([\d.,]+)", re.IGNORECASE)
_FOCUS = re.compile(r"Training Focus\s*:\s*([^\n\"\\]+)", re.IGNORECASE)

FOCUS_LABELS = {
    "recovery": "récupération",
    "base": "endurance de base",
    "aerobic endurance": "endurance",
    "endurance": "endurance",
    "tempo": "tempo",
    "threshold": "seuil",
    "lactate threshold": "seuil",
    "vo2 max": "VMA",
    "vo2max": "VMA",
    "anaerobic": "anaérobie",
    "anaerobic capacity": "anaérobie",
    "sprint": "vitesse",
    "speed": "vitesse",
}

# Relief à partir duquel les montées font naturellement grimper l'effet.
HILLY_METERS_PER_KM = 15.0

EASY_TYPES = frozenset({"aerobic_easy", "recovery", "return_to_running"})
LONG_TYPES = frozenset({"long_endurance"})
STEADY_TYPES = frozenset({"aerobic_endurance", "tempo"})
THRESHOLD_TYPES = frozenset({"threshold", "uphill_threshold", "race_specific"})
FAST_TYPES = frozenset({"vo2max", "speed_development", "uphill_strength"})


@dataclass(frozen=True, slots=True)
class TrainingEffect:
    aerobic: float | None
    anaerobic: float | None
    focus: str | None = None


@dataclass(frozen=True, slots=True)
class EffectReview:
    # « on_target », « too_hard » ou « too_soft » (« unknown » sans séance prévue).
    verdict: str
    text: str
    advice: str | None = None


def _number(pattern: re.Pattern[str], text: str) -> float | None:
    match = pattern.search(text)
    if not match:
        return None
    try:
        value = float(match.group(1).replace(",", "."))
    except ValueError:
        return None
    return value if 0 <= value <= 5 else None


def parse_training_effect(activity_detail: object) -> TrainingEffect | None:
    """Lit l'effet dans le résumé COROS (texte ou réponse MCP) ; None s'il n'y est pas."""

    summary = _text(activity_detail)
    if not summary.strip():
        return None
    aerobic = _number(_AEROBIC, summary)
    anaerobic = _number(_ANAEROBIC, summary)
    if aerobic is None and anaerobic is None:
        return None
    focus_match = _FOCUS.search(summary)
    focus = focus_match.group(1).strip() if focus_match else None
    return TrainingEffect(aerobic=aerobic, anaerobic=anaerobic, focus=focus or None)


def _decimal(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def effect_level(value: float) -> str:
    if value < 1:
        return "aucun"
    if value < 2:
        return "léger"
    if value < 3:
        return "entretien"
    if value < 4:
        return "progrès"
    if value < 5:
        return "fort"
    return "surcharge"


def describe_effect(effect: TrainingEffect) -> str:
    """« Effet mesuré par la montre : aérobie 4,1 (fort), anaérobie 2,2 (entretien). »"""

    parts = []
    if effect.aerobic is not None:
        parts.append(f"aérobie {_decimal(effect.aerobic)} ({effect_level(effect.aerobic)})")
    if effect.anaerobic is not None:
        parts.append(f"anaérobie {_decimal(effect.anaerobic)} ({effect_level(effect.anaerobic)})")
    text = "Effet mesuré par la montre : " + ", ".join(parts)
    focus = FOCUS_LABELS.get((effect.focus or "").casefold())
    if focus:
        text += f", surtout {focus}"
    return text + "."


def review_effect(
    effect: TrainingEffect,
    session_type: str | None,
    *,
    meters_per_km: float | None = None,
) -> EffectReview:
    """Compare l'effet mesuré à ce que la séance prévue devait faire travailler."""

    described = describe_effect(effect)
    aerobic = effect.aerobic
    anaerobic = effect.anaerobic or 0.0
    hilly = meters_per_km is not None and meters_per_km >= HILLY_METERS_PER_KM
    # En relief, les montées ajoutent de l'intensité sans faute de l'athlète.
    slack = 0.5 if hilly else 0.0

    if session_type in EASY_TYPES:
        if (aerobic is not None and aerobic > 3.5 + slack) or anaerobic > 1.0 + slack:
            return EffectReview(
                "too_hard",
                f"{described} C'est plus que ce qu'une sortie facile doit faire travailler.",
                "La prochaine sortie facile, ralentis et marche les montées raides : "
                "elle doit te laisser frais pour les séances clés.",
            )
        return EffectReview("on_target", f"{described} Juste ce qu'il faut pour une sortie facile.")

    if session_type in LONG_TYPES:
        if anaerobic > 2.0 + slack:
            return EffectReview(
                "too_hard",
                f"{described} Des efforts intenses se sont glissés dans la sortie longue.",
                "Sur les prochaines sorties longues, monte les côtes en marche active : "
                "l'endurance se construit à allure facile.",
            )
        return EffectReview("on_target", f"{described} Bon travail d'endurance, sans excès d'intensité.")

    if session_type in STEADY_TYPES:
        if aerobic is not None and aerobic < 2.5:
            return EffectReview(
                "too_soft",
                f"{described} Un peu léger pour une séance d'endurance active.",
                "La prochaine fois, tiens bien l'allure des blocs jusqu'au bout.",
            )
        if anaerobic > 2.0 + slack:
            return EffectReview(
                "too_hard",
                f"{described} Plus intense que prévu pour cette séance.",
                "Les blocs doivent rester confortables : vise le bas de la fourchette d'allure.",
            )
        return EffectReview("on_target", f"{described} Le travail prévu est fait.")

    if session_type in THRESHOLD_TYPES:
        if aerobic is not None and aerobic < 3.0:
            return EffectReview(
                "too_soft",
                f"{described} Un peu léger pour une séance au seuil.",
                "La prochaine fois, tiens l'allure des répétitions jusqu'à la dernière.",
            )
        return EffectReview("on_target", f"{described} Le travail au seuil est fait.")

    if session_type in FAST_TYPES:
        if anaerobic < 1.5 and (aerobic is None or aerobic < 3.0):
            return EffectReview(
                "too_soft",
                f"{described} Les répétitions n'ont pas été assez intenses pour ce travail.",
                "La prochaine fois, engage-toi davantage sur chaque répétition, quitte à en faire une de moins.",
            )
        return EffectReview("on_target", f"{described} Le travail rapide est fait.")

    return EffectReview("unknown", described)
