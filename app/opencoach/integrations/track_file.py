"""Lecture d'une sortie enregistrée en GPX ou TCX (archives Strava).

Les archives Strava contiennent, selon la montre ou l'application
d'origine, des fichiers FIT, GPX ou TCX (souvent compressés en .gz).
Ce module lit les traces horodatées GPX et TCX et produit le même
résumé que la lecture FIT : départ, durée, distance, dénivelé, FC, et
les flux (temps, distance, allure, FC, cadence, altitude, GPS).
"""

from __future__ import annotations

import math
import xml.etree.ElementTree as ElementTree
from dataclasses import dataclass
from datetime import datetime, timezone

from opencoach.integrations.fit_file import FitActivity, FitFileError, _climb
from opencoach.models.activity_detail import ActivityDetail, ActivityStream, ActivityStreams

MAX_TRACK_BYTES = 60 * 1024 * 1024
_EARTH_RADIUS_M = 6_371_000
# Au-delà, un écart entre deux points est une pause (montre arrêtée).
_PAUSE_SECONDS = 30
_MOVING_SPEED_MPS = 0.5

_SPORT_HINTS = {
    "running": "Course extérieure",
    "run": "Course extérieure",
    "trail": "Trail",
    "biking": "Vélo",
    "cycling": "Vélo",
    "ride": "Vélo",
    "walking": "Marche",
    "walk": "Marche",
    "hiking": "Randonnée",
    "hike": "Randonnée",
    "swimming": "Natation piscine",
}


@dataclass(frozen=True, slots=True)
class _Point:
    time: datetime
    latitude: float | None = None
    longitude: float | None = None
    altitude: float | None = None
    heart_rate: float | None = None
    cadence: float | None = None
    distance: float | None = None
    power: float | None = None


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def _number(text: str | None) -> float | None:
    if text is None:
        return None
    try:
        value = float(text.strip())
    except ValueError:
        return None
    return value if math.isfinite(value) else None


def _parse_time(text: str | None) -> datetime | None:
    if not text:
        return None
    try:
        moment = datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc).replace(tzinfo=None)


def _descendant(element: ElementTree.Element, name: str) -> ElementTree.Element | None:
    for child in element.iter():
        if child is not element and _local(child.tag) == name:
            return child
    return None


def _descendant_number(element: ElementTree.Element, *names: str) -> float | None:
    for name in names:
        found = _descendant(element, name)
        if found is not None:
            value = _number(found.text)
            if value is not None:
                return value
    return None


def _root(content: bytes, expected: str) -> ElementTree.Element:
    if len(content) > MAX_TRACK_BYTES:
        raise FitFileError("Le fichier est trop volumineux.")
    # Pas de DTD ni d'entités : ni un GPX ni un TCX n'en ont besoin.
    lowered = content[:4096].lower()
    if b"<!doctype" in lowered or b"<!entity" in content.lower():
        raise FitFileError("Fichier refusé (DTD ou entités).")
    try:
        root = ElementTree.fromstring(content.lstrip())
    except ElementTree.ParseError as exc:
        raise FitFileError(f"Ce fichier n'est pas un {expected.upper()} lisible.") from exc
    return root


def _gpx_points(root: ElementTree.Element) -> list[_Point]:
    points = []
    for element in root.iter():
        if _local(element.tag) != "trkpt":
            continue
        moment = _parse_time(getattr(_descendant(element, "time"), "text", None))
        if moment is None:
            continue
        points.append(
            _Point(
                time=moment,
                latitude=_number(element.get("lat")),
                longitude=_number(element.get("lon")),
                altitude=_descendant_number(element, "ele"),
                heart_rate=_descendant_number(element, "hr", "heartrate"),
                cadence=_descendant_number(element, "cad", "cadence"),
                power=_descendant_number(element, "power", "Watts"),
            )
        )
    return points


def _tcx_points(root: ElementTree.Element) -> list[_Point]:
    points = []
    for element in root.iter():
        if _local(element.tag) != "Trackpoint":
            continue
        moment = _parse_time(getattr(_descendant(element, "Time"), "text", None))
        if moment is None:
            continue
        position = _descendant(element, "Position")
        heart = _descendant(element, "HeartRateBpm")
        points.append(
            _Point(
                time=moment,
                latitude=_descendant_number(position, "LatitudeDegrees") if position is not None else None,
                longitude=_descendant_number(position, "LongitudeDegrees") if position is not None else None,
                altitude=_descendant_number(element, "AltitudeMeters"),
                heart_rate=_descendant_number(heart, "Value") if heart is not None else None,
                cadence=_descendant_number(element, "Cadence", "RunCadence"),
                distance=_descendant_number(element, "DistanceMeters"),
                power=_descendant_number(element, "Watts"),
            )
        )
    return points


def _haversine(a: _Point, b: _Point) -> float:
    if None in (a.latitude, a.longitude, b.latitude, b.longitude):
        return 0.0
    lat1, lat2 = math.radians(a.latitude), math.radians(b.latitude)
    dlat = lat2 - lat1
    dlon = math.radians(b.longitude - a.longitude)
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * _EARTH_RADIUS_M * math.asin(math.sqrt(h))


def _sport_from_text(*texts: str | None) -> str | None:
    for text in texts:
        if not text:
            continue
        lowered = text.strip().casefold()
        for hint, label in _SPORT_HINTS.items():
            if hint in lowered:
                return label
    return None


def _stream(name: str, values: list[float | None]) -> ActivityStream | None:
    if not any(value is not None for value in values):
        return None
    return ActivityStream(stream_type=name, data=tuple(values))


def _activity(points: list[_Point], sport_type: str, provider_activity_id: str, device: str | None) -> FitActivity:
    points = sorted(points, key=lambda point: point.time)
    if len(points) < 2:
        raise FitFileError("Le fichier ne contient pas de trace horodatée.")

    start = points[0].time
    times: list[float] = []
    distances: list[float] = []
    total = 0.0
    moving = 0.0
    for index, point in enumerate(points):
        if index:
            previous = points[index - 1]
            if point.distance is not None and previous.distance is not None:
                step = max(0.0, point.distance - previous.distance)
            else:
                step = _haversine(previous, point)
            total += step
            delta = (point.time - previous.time).total_seconds()
            if 0 < delta <= _PAUSE_SECONDS and step / delta >= _MOVING_SPEED_MPS:
                moving += delta
        times.append((point.time - start).total_seconds())
        distances.append(round(points[index].distance if points[index].distance is not None else total, 1))
    total = distances[-1] if distances else total

    # Allure lissée sur ±5 points pour gommer le bruit GPS.
    speeds: list[float | None] = []
    for index in range(len(points)):
        low, high = max(0, index - 5), min(len(points) - 1, index + 5)
        duration = times[high] - times[low]
        speeds.append(round((distances[high] - distances[low]) / duration, 3) if duration > 0 else None)

    running = sport_type in {"Course extérieure", "Trail", "Course sur tapis", "Marche", "Randonnée"}
    cadences = [
        (point.cadence * 2 if running and point.cadence < 120 else point.cadence)
        if point.cadence is not None
        else None
        for point in points
    ]
    heart_rates = [point.heart_rate for point in points if point.heart_rate]
    valid_cadences = [value for value in cadences if value]
    altitudes = [point.altitude for point in points if point.altitude is not None]
    powers = [point.power for point in points if point.power]
    gain, loss = _climb(altitudes)
    elapsed = times[-1]
    moving_seconds = moving or elapsed
    valid_speeds = [value for value in speeds if value is not None]

    detail = ActivityDetail(
        provider_activity_id=provider_activity_id,
        streams=ActivityStreams(
            time=_stream("time", times),
            distance=_stream("distance", distances),
            heartrate=_stream("heartrate", [point.heart_rate for point in points]),
            velocity_smooth=_stream("velocity_smooth", speeds),
            cadence=_stream("cadence", cadences),
            watts=_stream("watts", [point.power for point in points]),
            altitude=_stream("altitude", [point.altitude for point in points]),
            latitude=_stream("latitude", [point.latitude for point in points]),
            longitude=_stream("longitude", [point.longitude for point in points]),
        ),
    )
    return FitActivity(
        start_at=start,
        sport_type=sport_type,
        elapsed_time_seconds=round(elapsed) or None,
        moving_time_seconds=round(moving_seconds) or None,
        distance_m=round(total, 1) or None,
        elevation_gain_m=gain,
        elevation_loss_m=loss,
        average_speed_mps=round(total / moving_seconds, 3) if total and moving_seconds else None,
        max_speed_mps=max(valid_speeds) if valid_speeds else None,
        average_heart_rate=round(sum(heart_rates) / len(heart_rates)) if heart_rates else None,
        max_heart_rate=max(heart_rates) if heart_rates else None,
        average_cadence=round(sum(valid_cadences) / len(valid_cadences)) if valid_cadences else None,
        average_power_w=round(sum(powers) / len(powers)) if powers else None,
        calories=None,
        average_temperature_c=None,
        device_name=device,
        detail=detail,
    )


def read_gpx_activity(content: bytes, provider_activity_id: str) -> FitActivity:
    root = _root(content, "gpx")
    if _local(root.tag) != "gpx":
        raise FitFileError("Ce fichier n'est pas un GPX.")
    track_type = getattr(_descendant(root, "type"), "text", None)
    sport = _sport_from_text(track_type) or "Course extérieure"
    return _activity(_gpx_points(root), sport, provider_activity_id, root.get("creator"))


def read_tcx_activity(content: bytes, provider_activity_id: str) -> FitActivity:
    root = _root(content, "tcx")
    if _local(root.tag) != "TrainingCenterDatabase":
        raise FitFileError("Ce fichier n'est pas un TCX.")
    activity = _descendant(root, "Activity")
    sport = _sport_from_text(activity.get("Sport") if activity is not None else None) or "Course extérieure"
    creator = _descendant(root, "Creator")
    device = getattr(_descendant(creator, "Name"), "text", None) if creator is not None else None
    return _activity(_tcx_points(root), sport, provider_activity_id, device)


def read_track_title(content: bytes) -> str | None:
    """Nom inscrit dans un GPX (piste, sinon métadonnées), ou None."""

    if b"<gpx" not in content[:4096].lower():
        return None
    try:
        root = _root(content, "gpx")
    except FitFileError:
        return None
    for parent in ("trk", "metadata"):
        holder = _descendant(root, parent)
        if holder is None:
            continue
        for child in holder:
            if _local(child.tag) == "name" and (child.text or "").strip():
                return child.text.strip()[:200]
    return None
