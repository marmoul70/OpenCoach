"""Préparation des caches au démarrage du serveur.

Après une mise à jour, le premier affichage des activités (vignettes) et
du bilan de l'année (meilleurs temps) et de « Tes passages » relisait tous les flux : plusieurs
secondes. Un fil à part les prépare dès le démarrage, compte par compte ;
une erreur est ignorée (le calcul se refera à la demande).
"""

from __future__ import annotations

import logging
import sys
from datetime import date
from threading import Thread

logger = logging.getLogger(__name__)


def warm_caches() -> None:
    from sqlalchemy import select

    from opencoach.database.models import AthleteProfile
    from opencoach.database.session import SessionLocal
    from opencoach.services.activity_previews import activity_previews
    from opencoach.services.best_efforts import year_best_efforts
    from opencoach.services.climb_efficiency import load_climb_efficiency
    from opencoach.services.climb_profile import load_climb_profile
    from opencoach.services.personal_heatmap import personal_heatmap
    from opencoach.services.route_passages import _boxes as passage_boxes

    today = date.today()
    with SessionLocal() as db:
        for profile_id in db.scalars(select(AthleteProfile.id)).all():
            for step in (
                lambda: activity_previews(db, profile_id),
                lambda: year_best_efforts(db, profile_id, year=today.year, today=today),
                # Bilan de l'an dernier : 1,4 s au premier affichage sinon.
                lambda: year_best_efforts(db, profile_id, year=today.year - 1, today=today),
                lambda: load_climb_profile(db, athlete_profile_id=profile_id),
                lambda: load_climb_efficiency(db, athlete_profile_id=profile_id),
                lambda: passage_boxes(db, profile_id),
                lambda: personal_heatmap(db, profile_id),
            ):
                try:
                    step()
                except Exception:  # noqa: BLE001 - le calcul se refera à la demande
                    db.rollback()
                    logger.info("Préparation d'un cache impossible", exc_info=True)


def start_cache_warmup() -> None:
    """Lance la préparation dans un fil à part (jamais pendant les tests)."""

    if "pytest" in sys.modules:
        return
    Thread(target=warm_caches, name="opencoach-cache-warmup", daemon=True).start()
