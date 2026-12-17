"""Historique de forme COROS, relevé une seule fois (EvoLab, jusqu'à un an).

COROS donne, jour par jour, la VO2max, le niveau, l'allure et la FC au seuil
et la charge (6 semaines = forme CTL, 7 jours = fatigue ATL). Les relevés
quotidiens d'OpenCoach ne commencent qu'à la connexion de la montre : cet
historique remplit le passé pour la progression (Forme), la suggestion de
VMA et la courbe de forme, **sans jamais remplacer une valeur déjà là**.
Les prédictions de course ne figurent pas dans l'historique COROS.

Ce n'est pas un rattrapage de l'historique des sorties (refusé par
l'athlète) : seules des mesures de forme sont lues, en un appel.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CorosDailyData, IntegrationConnection
from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE
from opencoach.integrations.coros.fitness_status import collect_text, parse_evolab_history
from opencoach.integrations.coros.wellness_mapper import map_coros_wellness_report
from opencoach.services.coros_fitness_status import EVOLAB_TOOL, FITNESS_CATEGORY

logger = logging.getLogger(__name__)

HISTORY_DONE_KEY = "coros_evolab_history"
TRAINING_LOAD_CATEGORY = "training_load"
# Limite de COROS pour l'historique EvoLab.
HISTORY_DAYS = 366


def import_coros_fitness_history(
    db: Session,
    athlete_profile_id: UUID,
    client: Any,
    *,
    today: date,
) -> dict[str, int]:
    """Relève l'historique EvoLab ; retourne le nombre de jours ajoutés."""

    start = today - timedelta(days=HISTORY_DAYS - 1)
    text = collect_text(client.call_tool(EVOLAB_TOOL, {
        "section": "overview",
        "startDate": start.strftime("%Y%m%d"),
        "endDate": today.strftime("%Y%m%d"),
    }))
    history = parse_evolab_history(text)
    return {
        "fitness": _store_fitness(db, athlete_profile_id, history),
        "load": _store_load(db, athlete_profile_id, history),
    }


def _store_fitness(db: Session, athlete_profile_id: UUID, history: list[dict[str, Any]]) -> int:
    known = set(db.scalars(select(CorosDailyData.metric_date).where(
        CorosDailyData.athlete_profile_id == athlete_profile_id,
        CorosDailyData.category == FITNESS_CATEGORY,
    )))
    added = 0
    for entry in history:
        day = date.fromisoformat(entry["date"])
        if day in known or (entry["vo2max"] is None and entry["threshold_pace_seconds_per_km"] is None):
            continue
        db.add(CorosDailyData(
            athlete_profile_id=athlete_profile_id,
            metric_date=day,
            category=FITNESS_CATEGORY,
            payload={
                "vo2max": entry["vo2max"],
                "running_level": entry["running_level"],
                "threshold_pace_seconds_per_km": entry["threshold_pace_seconds_per_km"],
                "threshold_hr": entry["threshold_hr"],
                # Pas de prédictions dans l'historique COROS.
                "predictions": {},
                "source": "evolab_history",
            },
        ))
        added += 1
    return added


def _store_load(db: Session, athlete_profile_id: UUID, history: list[dict[str, Any]]) -> int:
    """Charge des jours qui précèdent les relevés déjà enregistrés.

    Gardée comme un relevé « training_load » au même texte que COROS, pour
    que la reconstruction des journées (``rebuild``) la retrouve, puis
    fusionnée dans les journées sans écraser une valeur présente.
    """

    from opencoach.database.repositories.sql_wellness import SqlWellnessRepository

    first_known = db.scalar(
        select(CorosDailyData.metric_date)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == TRAINING_LOAD_CATEGORY,
        )
        .order_by(CorosDailyData.metric_date)
        .limit(1)
    )
    # Les relevés existants couvrent les 7 jours qui précèdent leur date.
    limit = first_known - timedelta(days=7) if first_known else None
    days = [
        entry for entry in history
        if entry["load_long"] is not None and entry["load_short"] is not None
        and (limit is None or date.fromisoformat(entry["date"]) <= limit)
    ]
    if not days:
        return 0

    text = "Training Load Assessment\n========================\n\n" + "\n".join(
        f"{entry['date']}\nShort-Term Load: {entry['load_short']:g}\n"
        f"Long-Term Load: {entry['load_long']:g}\n"
        for entry in reversed(days)
    )
    first_day = date.fromisoformat(days[0]["date"])
    payload = {"data": text, "source": "evolab_history"}
    db.add(CorosDailyData(
        athlete_profile_id=athlete_profile_id,
        metric_date=first_day,
        category=TRAINING_LOAD_CATEGORY,
        payload=payload,
    ))

    repository = SqlWellnessRepository(db)
    for mapped in map_coros_wellness_report(TRAINING_LOAD_CATEGORY, payload, first_day):
        existing = repository.get_by_date(athlete_profile_id, mapped.date, provider="coros")
        if existing is None:
            repository.save_wellness_day(athlete_profile_id, mapped)
            continue
        if existing.fitness_ctl is None and existing.fatigue_atl is None:
            existing.fitness_ctl = mapped.fitness_ctl
            existing.fatigue_atl = mapped.fatigue_atl
            repository.save_wellness_day(athlete_profile_id, existing)
    return len(days)


def import_fitness_history_once_safely(
    db: Session,
    athlete_profile_id: UUID,
    client: Any,
    *,
    log: logging.Logger | None = None,
) -> None:
    """Appelée après les bilans : une seule fois par compte COROS, n'échoue jamais."""

    connection = db.scalar(select(IntegrationConnection).where(
        IntegrationConnection.athlete_profile_id == athlete_profile_id,
        IntegrationConnection.provider == "coros",
    ))
    if connection is None or (connection.config or {}).get(HISTORY_DONE_KEY):
        return
    now = datetime.now(timezone.utc)
    try:
        added = import_coros_fitness_history(
            db, athlete_profile_id, client, today=now.astimezone(ATHLETE_TIMEZONE).date(),
        )
        connection.config = {
            **(connection.config or {}),
            HISTORY_DONE_KEY: {"at": now.isoformat(), **added},
        }
        db.commit()
        (log or logger).info(
            "Historique de forme COROS : %s jours de bilan, %s jours de charge.",
            added["fitness"], added["load"],
        )
    except Exception:  # noqa: BLE001
        db.rollback()
        (log or logger).exception("Historique de forme COROS impossible.")
