"""Jours de fête : Noël et le Nouvel An (règles pures).

Aucune séance n'est programmée ces jours-là (demande de l'athlète) ; le coach
propose seulement, en option, une sortie en endurance facile. Les vœux partent
avec la notification de l'anniversaire (type ``birthday``).
"""

from __future__ import annotations

from datetime import date

REST_HOLIDAYS = {(12, 25): "Noël", (1, 1): "Nouvel An"}
EASY_RUN_OFFER = "Pas de séance aujourd'hui ; si tu en as envie, 40 à 50 min en endurance facile, rien de plus."

_CHRISTMAS = (
    "Aujourd'hui, la seule côte au programme, c'est la bûche. Vas-y doucement : la dinde ne compte pas comme du renforcement.",
    "Petit rappel du coach : le foie gras n'est pas une boisson d'effort et trois parts de bûche ne font pas un fractionné.",
    "Le seul ravito du jour, c'est le repas de famille : mange lentement, il n'y a pas de barrière horaire.",
    "Endurance à table autorisée, mais garde un peu de place pour courir la semaine prochaine.",
)
_NEW_YEAR = (
    "Résolution n°1 : courir plus. Résolution n°2 : ne pas fêter chaque kilomètre avec une part de galette.",
    "Le réveillon, c'était ton dernier ravito de l'année : aujourd'hui, de l'eau, du repos et de beaux projets de courses.",
    "Que cette année t'apporte de beaux records… et que les chocolats ne s'invitent pas dans ton plan nutrition.",
    "Nouvelle année, nouveaux kilomètres : commence par digérer ceux du réveillon, le coach s'occupe du reste.",
)


def holiday_name(day: date) -> str | None:
    return REST_HOLIDAYS.get((day.month, day.day))


def is_rest_holiday(day: date) -> bool:
    return holiday_name(day) is not None


def holiday_wish(day: date, first_name: str = "") -> tuple[str, str] | None:
    """(titre, texte) des vœux du jour ; une phrase différente chaque année."""

    name = first_name.strip()
    if (day.month, day.day) == (12, 25):
        title, lines = "Joyeux Noël !", _CHRISTMAS
        greeting = f"Joyeux Noël {name} !" if name else "Joyeux Noël !"
    elif (day.month, day.day) == (1, 1):
        title, lines = "Bonne année !", _NEW_YEAR
        greeting = f"Bonne année {name} !" if name else "Bonne année !"
    else:
        return None
    return title, f"{greeting} {lines[day.year % len(lines)]} {EASY_RUN_OFFER}"
