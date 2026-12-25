"""Une gêne qui revient (règles pures, sans IA).

Les zones signalées dans le Ressenti sont relues sur trois semaines : la même zone, du
même côté, signalée au moins trois jours différents est une gêne qui revient. Si la
plupart de ces jours suivent un même genre de séance (la veille), on le dit : c'est une
piste, jamais un diagnostic. Le coach ne change rien au programme ; il conseille et
renvoie vers un professionnel si la gêne dure.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta

WINDOW_DAYS = 21
MIN_DAYS = 3
# Une gêne plus signalée depuis une semaine est considérée comme passée.
STALE_DAYS = 7
# Lien avec un genre de séance : au moins deux jours, et les deux tiers d'entre eux.
LINK_MIN_DAYS = 2
LINK_SHARE = 2 / 3

# Masculin / féminin pour accorder « signalé ».
_AREAS = {
    "head": ("Ta tête", False),
    "neck": ("Ton cou", True),
    "shoulder": ("Ton épaule", False),
    "back": ("Ton dos", True),
    "lower_back": ("Ton bas du dos", True),
    "hip": ("Ta hanche", False),
    "groin": ("Ton aine", False),
    "thigh": ("Ta cuisse", False),
    "knee": ("Ton genou", True),
    "calf": ("Ton mollet", True),
    "shin": ("Ton tibia", True),
    "ankle": ("Ta cheville", False),
    "achilles": ("Ton tendon d'Achille", True),
    "foot": ("Ton pied", True),
}
_SIDES = {"left": ("gauche", "gauche"), "right": ("droit", "droite")}

_FAMILIES = {
    "downhill_specificity": "descente",
    "uphill_strength": "côte",
    "uphill_strength_endurance": "côte",
    "uphill_threshold": "côte",
    "long_endurance": "sortie longue",
    "vo2max": "fractionné rapide",
    "speed_development": "fractionné rapide",
    "threshold": "séance au seuil",
}
_FAMILY_TIPS = {
    "descente": "En descente, raccourcis le pas, regard loin devant, et limite les longues descentes quelque temps.",
    "côte": "En côte, garde un pas court et une cadence haute, et alterne avec de la marche active.",
    "sortie longue": "Sur les sorties longues, fais des pauses marchées et vérifie l'usure de tes chaussures.",
    "fractionné rapide": "Sur les fractions rapides, échauffe-toi plus longuement et garde une foulée relâchée.",
    "séance au seuil": "Sur les séances au seuil, échauffe-toi plus longuement et vise le bas de la fourchette.",
}


@dataclass(frozen=True, slots=True)
class PainSignal:
    day: date
    area: str
    side: str


@dataclass(frozen=True, slots=True)
class DoneSession:
    day: date
    type: str


@dataclass(frozen=True, slots=True)
class RecurringPain:
    area: str
    side: str
    days: int
    last_day: date
    linked_family: str | None
    message: str


def _family_of(session_type: str) -> str | None:
    return _FAMILIES.get(session_type)


def _subject(area: str, side: str) -> tuple[str, bool]:
    label, masculine = _AREAS[area]
    words = _SIDES.get(side)
    if words is not None:
        label = f"{label} {words[0] if masculine else words[1]}"
    return label, masculine


def find_recurring_pain(
    signals: list[PainSignal],
    sessions: list[DoneSession],
    *,
    today: date,
) -> list[RecurringPain]:
    """Gênes signalées au moins trois jours sur trois semaines, la plus récente d'abord."""

    start = today - timedelta(days=WINDOW_DAYS - 1)
    days_by_zone: dict[tuple[str, str], set[date]] = defaultdict(set)
    for signal in signals:
        if signal.area not in _AREAS or not start <= signal.day <= today:
            continue
        side = signal.side if signal.side in _SIDES else ""
        days_by_zone[(signal.area, side)].add(signal.day)

    families_by_day: dict[date, set[str]] = defaultdict(set)
    for session in sessions:
        family = _family_of(session.type)
        if family is not None:
            families_by_day[session.day].add(family)

    found: list[RecurringPain] = []
    for (area, side), days in days_by_zone.items():
        last_day = max(days)
        if len(days) < MIN_DAYS or (today - last_day).days > STALE_DAYS:
            continue
        counts: dict[str, int] = defaultdict(int)
        for day in days:
            # Le Ressenti se note le matin : la séance en cause est celle de la veille.
            for family in families_by_day.get(day - timedelta(days=1), ()):
                counts[family] += 1
        linked = None
        if counts:
            family, count = max(counts.items(), key=lambda item: (item[1], item[0]))
            if count >= LINK_MIN_DAYS and count >= LINK_SHARE * len(days):
                linked = family
        found.append(
            RecurringPain(
                area=area,
                side=side,
                days=len(days),
                last_day=last_day,
                linked_family=linked,
                message=_message(area, side, len(days), linked, len(days) == counts.get(linked or "", -1)),
            )
        )
    found.sort(key=lambda item: (item.last_day, item.days), reverse=True)
    return found


def _message(area: str, side: str, days: int, family: str | None, every_time: bool) -> str:
    subject, masculine = _subject(area, side)
    signaled = "signalé" if masculine else "signalée"
    text = f"{subject} est {signaled} {days} fois en trois semaines"
    if family is not None:
        article = {"descente": "d'une séance de", "côte": "d'une séance de", "fractionné rapide": "d'un"}.get(family, "d'une")
        when = "à chaque fois" if every_time else "le plus souvent"
        text += f", {when} le lendemain {article} {family}. {_FAMILY_TIPS[family]}"
    else:
        text += ". Une gêne qui revient se soigne tôt : garde tes sorties faciles sans douleur et renforce la zone."
    return (
        f"{text} Si elle revient encore ou dure plus d'une semaine, montre-la à un kiné ou à un médecin."
    )
