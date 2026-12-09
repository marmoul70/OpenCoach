"""Import d'une sortie depuis un fichier FIT (export Strava ou autre).

La sortie est enregistrée sous le fournisseur « fit » avec son détail
(flux, tours). Une sortie déjà présente à la même heure (COROS,
Intervals.icu ou un import précédent) n'est pas dupliquée : son
identifiant est renvoyé pour que l'athlète puisse l'utiliser.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity as ActivityModel
from opencoach.database.repositories.sql_activity_detail import SqlActivityDetailRepository
from opencoach.integrations.fit_file import read_fit_activity

PROVIDER = "fit"
MAX_FIT_BYTES = 25 * 1024 * 1024
ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
# Même fenêtre que le dédoublonnage des statistiques.
_DUPLICATE_WINDOW = timedelta(minutes=10)

PROVIDER_LABELS = {
    "coros": "synchronisée depuis COROS",
    "intervals": "synchronisée depuis Intervals.icu",
    "fit": "importée depuis un fichier FIT",
}


@dataclass(frozen=True, slots=True)
class FitImportResult:
    activity: ActivityModel
    created: bool  # False : la sortie existait déjà


def _identifier(athlete_profile_id: UUID, content: bytes) -> str:
    digest = hashlib.sha256(athlete_profile_id.bytes + content).hexdigest()
    return f"fit-{digest[:24]}"


def import_fit_activity(
    db: Session,
    athlete_profile_id: UUID,
    content: bytes,
    *,
    file_name: str | None = None,
) -> FitImportResult:
    """Crée la sortie du fichier (ou retrouve celle qui existe déjà)."""

    identifier = _identifier(athlete_profile_id, content)
    parsed = read_fit_activity(content, identifier)

    existing = db.scalars(
        select(ActivityModel).where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.start_at >= parsed.start_at - _DUPLICATE_WINDOW,
            ActivityModel.start_at <= parsed.start_at + _DUPLICATE_WINDOW,
        )
    ).first()
    if existing is not None:
        return FitImportResult(activity=existing, created=False)

    local = parsed.start_at.replace(tzinfo=ZoneInfo("UTC")).astimezone(ATHLETE_TIMEZONE)
    name = (file_name or "").rsplit(".", 1)[0].strip() or f"{parsed.sport_type} du {local:%d/%m}"
    activity = ActivityModel(
        athlete_profile_id=athlete_profile_id,
        provider=PROVIDER,
        provider_activity_id=identifier,
        source="Fichier FIT",
        source_file_name=(file_name or None) and file_name[:255],
        name=name[:200],
        sport_type=parsed.sport_type,
        start_at=parsed.start_at,
        start_at_local=local.replace(tzinfo=None),
        device_name=parsed.device_name,
        elapsed_time_seconds=parsed.elapsed_time_seconds,
        moving_time_seconds=parsed.moving_time_seconds,
        distance_m=parsed.distance_m,
        elevation_gain_m=parsed.elevation_gain_m,
        elevation_loss_m=parsed.elevation_loss_m,
        average_speed_mps=parsed.average_speed_mps,
        max_speed_mps=parsed.max_speed_mps,
        average_heart_rate=parsed.average_heart_rate,
        max_heart_rate=parsed.max_heart_rate,
        average_cadence=parsed.average_cadence,
        average_power_w=parsed.average_power_w,
        calories=parsed.calories,
        average_temperature_c=parsed.average_temperature_c,
    )
    db.add(activity)
    db.flush()
    SqlActivityDetailRepository(db).save_activity_detail(athlete_profile_id, parsed.detail)
    db.commit()
    return FitImportResult(activity=activity, created=True)
