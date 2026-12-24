"""Outils du serveur MCP COROS dont OpenCoach a besoin.

COROS renomme parfois ses outils sans prévenir (2026-12-17 : six outils
remplacés). Une catégorie dont l'outil manque était sautée en silence ;
désormais, chaque synchro compare la liste de COROS à celle-ci et écrit une
erreur dans le journal (notifiée aux admins) dès qu'un outil disparaît.
Ajouter ici tout nouvel outil appelé.
"""

from __future__ import annotations

import logging
from collections.abc import Iterable

logger = logging.getLogger(__name__)

REQUIRED_TOOLS = {
    # Sorties
    "querySportRecords": "liste des sorties",
    "queryActivitySummary": "résumé des sorties (charge, dénivelé, ressenti)",
    "queryActivityDetail": "FC de récupération après chaque sortie",
    "queryActivityFitFileDownloadUrls": "détail des sorties (fichiers FIT)",
    # Santé et forme
    "queryDailyHealthData": "résumé santé du jour (pas, FC, stress)",
    "querySleepOverview": "sommeil",
    "querySleepHrv": "VFC",
    "querySleepStages": "phases du sommeil",
    "queryActivityLapData": "tours des vieilles sorties",
    "queryStressTimeSeries": "courbe de stress",
    "queryHealthCheckTimeSeries": "relevés de bien-être",
    "queryPersonalRecords": "records de course",
    "queryEvoLab": "récupération, VO2max, seuil, prédictions et charge",
    # Séances envoyées à la montre
    "createScheduledWorkout": "envoi d'une séance",
    "updateScheduledWorkout": "mise à jour d'une séance envoyée",
    "queryScheduledWorkoutDetails": "vérification d'une séance envoyée",
    "queryTrainingSchedule": "calendrier COROS",
    # Matériel
    "queryDevices": "montres et capteurs (numéro de série, garantie)",
    # Parcours
    "uploadRouteFile": "envoi d'un parcours",
}


def missing_tools(available: Iterable[str]) -> list[str]:
    names = set(available)
    return sorted(tool for tool in REQUIRED_TOOLS if tool not in names)


def report_missing_tools(available: Iterable[str]) -> list[str]:
    """Écrit une erreur dans le journal si un outil attendu a disparu."""

    missing = missing_tools(available)
    if missing:
        logger.error(
            "COROS ne fournit plus %s (%s) : l'outil a sans doute été renommé, "
            "comparer la liste des outils COROS avec integrations/coros/required_tools.py.",
            ", ".join(missing),
            "; ".join(REQUIRED_TOOLS[tool] for tool in missing),
        )
    return missing
