"""Sortie longue « pic » réellement prévue par le programme, course par course.

Le débrief, le bilan de la semaine et le mot du coach annoncent la sortie
longue la plus longue avant une course. Ils la lisent ici, dans la trajectoire
du programme, plutôt que de la recalculer : le programme ne promet que ce qui
est atteignable (progression plafonnée, semaines allégées), et les textes
doivent dire la même chose que lui.
"""

from __future__ import annotations

import logging
from datetime import date
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.coaching.coach_reading import PlannedPeak

logger = logging.getLogger(__name__)


def planned_long_run_peaks(
    athlete_profile_id: UUID,
    context_builder,
    db: Session,
) -> dict[tuple[str, date], PlannedPeak]:
    """Pic de sortie longue prévu pour chaque course préparée par la trajectoire.

    Clé : (nom, date) de la course. Vide si la trajectoire est indisponible
    (pas d'objectif principal, profil incomplet…) : les textes se taisent alors
    sur la durée à viser plutôt que d'annoncer un chiffre que le programme ne
    tiendra pas.
    """

    # Import tardif : la trajectoire charge tout le moteur.
    from opencoach.api.coach import get_coach_trajectory

    try:
        trajectory = get_coach_trajectory(
            athlete_profile_id=athlete_profile_id,
            context_builder=context_builder,
            db=db,
        )
    except Exception:  # noqa: BLE001 - un texte sans durée visée plutôt qu'une erreur
        logger.info("Trajectoire indisponible pour la sortie longue visée.", exc_info=True)
        return {}
    if trajectory is None:
        return {}
    peaks: dict[tuple[str, date], PlannedPeak] = {}
    for week in trajectory.weeks:
        name, race_day, minutes = week.focus_race_name, week.focus_race_date, week.long_run_target_minutes
        if not name or race_day is None or not minutes or week.week_start >= race_day:
            continue
        key = (name, race_day)
        current = peaks.get(key)
        # La plus longue ; à égalité, la première semaine qui l'atteint.
        if current is None or minutes > current.minutes:
            peaks[key] = PlannedPeak(minutes=int(round(minutes)), week_start=week.week_start)
    return peaks
