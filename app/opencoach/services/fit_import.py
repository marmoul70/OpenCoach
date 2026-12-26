"""Import d'une sortie depuis un fichier FIT (export Strava ou autre).

La sortie est enregistrée sous le fournisseur « fit » avec son détail
(flux, tours). Une sortie déjà présente à la même heure (COROS,
Intervals.icu ou un import précédent) n'est pas dupliquée : son
identifiant est renvoyé pour que l'athlète puisse l'utiliser, et le détail du
fichier la complète si elle n'en avait pas (COROS ne fournit plus le fichier
des sorties de plus de trois mois environ).
"""

from __future__ import annotations

import gzip
import hashlib
import io
from dataclasses import dataclass, replace
from datetime import timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity as ActivityModel
from opencoach.database.repositories.sql_activity_detail import SqlActivityDetailRepository
from opencoach.integrations.fit_file import FitFileError, read_fit_activity
from opencoach.integrations.intervals.mapper import french_default_name
from opencoach.integrations.track_file import read_gpx_activity, read_tcx_activity, read_track_title

PROVIDER = "fit"
MAX_FIT_BYTES = 25 * 1024 * 1024
MAX_UNCOMPRESSED_BYTES = 60 * 1024 * 1024
ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
# Même fenêtre que le dédoublonnage des statistiques.
_DUPLICATE_WINDOW = timedelta(minutes=10)

PROVIDER_LABELS = {
    "coros": "synchronisée depuis COROS",
    "intervals": "synchronisée depuis Intervals.icu",
    "fit": "importée depuis un fichier",
}


@dataclass(frozen=True, slots=True)
class FitImportResult:
    activity: ActivityModel
    created: bool  # False : la sortie existait déjà


def _identifier(athlete_profile_id: UUID, content: bytes) -> str:
    digest = hashlib.sha256(athlete_profile_id.bytes + content).hexdigest()
    return f"fit-{digest[:24]}"


class DetailMismatchError(ValueError):
    """Le fichier ne correspond pas à la sortie (heure ou distance trop différente)."""


def _parse(content: bytes, file_name: str | None, identifier: str):
    content = _decompress(content)
    return _reader(content, file_name)(content, identifier)


def _matches(activity: ActivityModel, parsed) -> bool:
    if abs(parsed.start_at - activity.start_at) > _DUPLICATE_WINDOW:
        return False
    if activity.distance_m and parsed.distance_m:
        return abs(parsed.distance_m - activity.distance_m) <= 0.15 * activity.distance_m
    return True


def _save_detail(db: Session, athlete_profile_id: UUID, activity: ActivityModel, parsed) -> None:
    SqlActivityDetailRepository(db).save_activity_detail(athlete_profile_id, parsed.detail)
    if parsed.device_name and parsed.device_name != "Strava" and not activity.device_name:
        activity.device_name = parsed.device_name[:120]


def attach_detail_from_file(
    db: Session,
    athlete_profile_id: UUID,
    activity: ActivityModel,
    content: bytes,
    *,
    file_name: str | None = None,
) -> str:
    """Complète une sortie existante avec le détail d'un fichier de la montre.

    Retourne ``imported`` ou ``already`` (détail déjà présent) ; lève
    ``DetailMismatchError`` si le fichier est celui d'une autre sortie.
    """

    repository = SqlActivityDetailRepository(db)
    if repository.get_activity_detail(athlete_profile_id, activity.id) is not None:
        return "already"
    parsed = _parse(content, file_name, activity.provider_activity_id)
    if not _matches(activity, parsed):
        raise DetailMismatchError(
            "Ce fichier n'est pas celui de cette sortie : l'heure de départ ou la distance ne correspond pas."
        )
    _save_detail(db, athlete_profile_id, activity, parsed)
    db.commit()
    return "imported"


def _decompress(content: bytes) -> bytes:
    """Décompresse un .gz (archives Strava) sans dépasser la taille maximale."""

    if content[:2] != b"\x1f\x8b":
        return content
    try:
        with gzip.GzipFile(fileobj=io.BytesIO(content)) as stream:
            data = stream.read(MAX_UNCOMPRESSED_BYTES + 1)
    except (OSError, EOFError) as exc:
        raise FitFileError("Fichier compressé illisible.") from exc
    if len(data) > MAX_UNCOMPRESSED_BYTES:
        raise FitFileError("Le fichier décompressé est trop volumineux.")
    return data


def _reader(content: bytes, file_name: str | None):
    name = (file_name or "").lower().removesuffix(".gz")
    head = content[:512].lstrip().lower()
    if name.endswith(".fit") or content[8:12] == b".FIT":
        return read_fit_activity
    if name.endswith(".gpx") or b"<gpx" in head:
        return read_gpx_activity
    if name.endswith(".tcx") or b"<trainingcenterdatabase" in head:
        return read_tcx_activity
    raise FitFileError("Format non reconnu : seuls les fichiers FIT, GPX et TCX sont importés.")


# Nom de sortie d'après le sport et l'heure, comme les montres : « Course du soir ».
_MOMENT_HOURS = ((11, "du matin"), (14, "du midi"), (18, "de l'après-midi"), (22, "du soir"))


def default_title(sport_type: str, hour: int) -> str:
    sport = sport_type.lower()
    label = (
        "Trail" if "trail" in sport else
        "Course" if "course" in sport or "run" in sport else
        "Marche" if "marche" in sport or "walk" in sport else
        "Randonnée" if "rando" in sport or "hike" in sport else
        "Vélo" if "vélo" in sport or "velo" in sport or "ride" in sport or "cycl" in sport else
        sport_type
    )
    moment = next((text for limit, text in _MOMENT_HOURS if hour < limit), "de nuit")
    return f"{label} {moment}"


def _file_title(file_name: str | None) -> str | None:
    """Nom du fichier, s'il dit quelque chose : un numéro (export Strava) ou « sortie » non."""

    stem = (file_name or "").rsplit("/", 1)[-1].removesuffix(".gz").rsplit(".", 1)[0].replace("_", " ").strip()
    if not stem or stem.replace("-", "").replace(" ", "").isdigit() or stem.lower() in {"sortie", "activity", "activité", "track"}:
        return None
    return french_default_name(stem)


def import_activity_file(
    db: Session,
    athlete_profile_id: UUID,
    content: bytes,
    *,
    file_name: str | None = None,
    name: str | None = None,
    sport: str | None = None,
    source: str = "Fichier FIT",
) -> FitImportResult:
    """Crée la sortie d'un fichier FIT, GPX ou TCX (éventuellement .gz).

    ``name`` et ``sport`` (libellés de l'archive Strava) priment sur ceux
    du fichier. Une sortie déjà présente à ±10 min est réutilisée.
    """

    content = _decompress(content)
    identifier = _identifier(athlete_profile_id, content)
    parsed = _reader(content, file_name)(content, identifier)
    sport_label = strava_sport_label(sport)
    if sport_label:
        parsed = replace(parsed, sport_type=sport_label)
    title = (name or "").strip() or french_default_name(read_track_title(content) or "").strip()
    trail_label = refine_trail_sport(
        parsed.sport_type, title or file_name, parsed.distance_m, parsed.elevation_gain_m
    )
    if trail_label != parsed.sport_type:
        parsed = replace(parsed, sport_type=trail_label)

    existing = db.scalars(
        select(ActivityModel).where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.start_at >= parsed.start_at - _DUPLICATE_WINDOW,
            ActivityModel.start_at <= parsed.start_at + _DUPLICATE_WINDOW,
        )
    ).first()
    if existing is not None:
        # Sortie déjà là sans son détail (COROS trop ancien, par exemple) : le fichier la complète.
        repository = SqlActivityDetailRepository(db)
        if repository.get_activity_detail(athlete_profile_id, existing.id) is None and _matches(existing, parsed):
            detail = _parse(content, file_name, existing.provider_activity_id)
            _save_detail(db, athlete_profile_id, existing, detail)
            db.commit()
        return FitImportResult(activity=existing, created=False)

    local = parsed.start_at.replace(tzinfo=ZoneInfo("UTC")).astimezone(ATHLETE_TIMEZONE)
    name = title or _file_title(file_name) or default_title(parsed.sport_type, local.hour)
    activity = ActivityModel(
        athlete_profile_id=athlete_profile_id,
        provider=PROVIDER,
        provider_activity_id=identifier,
        source=source[:100],
        source_file_name=(file_name or None) and file_name[:255],
        name=name[:200],
        sport_type=parsed.sport_type,
        start_at=parsed.start_at,
        start_at_local=local.replace(tzinfo=None),
        # Strava réécrit les fichiers FIT : « Strava » n'est pas la montre.
        device_name=None if parsed.device_name == "Strava" else parsed.device_name,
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


# Types d'activité de l'export Strava (anglais et français) → libellé OpenCoach.
_STRAVA_SPORTS = {
    "run": "Course extérieure",
    "course à pied": "Course extérieure",
    "course": "Course extérieure",
    "trail run": "Trail",
    "trail": "Trail",
    "virtual run": "Course sur tapis",
    "course virtuelle": "Course sur tapis",
    "ride": "Vélo",
    "vélo": "Vélo",
    "sortie vélo": "Vélo",
    "virtual ride": "Vélo d'intérieur",
    "vélo virtuel": "Vélo d'intérieur",
    "mountain bike ride": "VTT",
    "vtt": "VTT",
    "gravel ride": "Gravel",
    "walk": "Marche",
    "marche": "Marche",
    "hike": "Randonnée",
    "randonnée": "Randonnée",
    "swim": "Natation piscine",
    "natation": "Natation piscine",
    "weight training": "Renforcement musculaire",
    "musculation": "Renforcement musculaire",
    "workout": "Renforcement musculaire",
    "entraînement": "Renforcement musculaire",
}


# L'export Strava ne distingue pas toujours le trail de la course sur route.
TRAIL_MIN_GAIN_PER_KM = 25
TRAIL_MIN_DISTANCE_M = 2000
_ROAD_LABELS = frozenset({"Course extérieure", "Run"})


def refine_trail_sport(
    sport_type: str,
    name: str | None,
    distance_m: float | None,
    elevation_gain_m: float | None,
) -> str:
    """« Trail » pour une course nommée trail ou à au moins 25 m de D+ par km."""

    if sport_type not in _ROAD_LABELS:
        return sport_type
    if name and "trail" in name.lower():
        return "Trail"
    if (
        distance_m
        and distance_m >= TRAIL_MIN_DISTANCE_M
        and elevation_gain_m
        and elevation_gain_m * 1000 / distance_m >= TRAIL_MIN_GAIN_PER_KM
    ):
        return "Trail"
    return sport_type


def strava_sport_label(sport: str | None) -> str | None:
    if not sport:
        return None
    return _STRAVA_SPORTS.get(sport.strip().casefold())
