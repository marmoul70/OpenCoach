"""Numéro de semaine continu, pour les rotations d'une semaine sur deux ou sur trois.

Le numéro ISO repart à 1 chaque année : après une année de 53 semaines, deux
semaines impaires se suivent et la rotation sert deux fois la même séance.
"""

from __future__ import annotations

from datetime import date, timedelta

# Lundi de la semaine 1 de 2026 : en 2026, le numéro est celui du calendrier.
_FIRST_MONDAY = date(2025, 12, 29)


def continuous_week_number(day: date) -> int:
    monday = day - timedelta(days=day.weekday())
    return (monday - _FIRST_MONDAY).days // 7 + 1
