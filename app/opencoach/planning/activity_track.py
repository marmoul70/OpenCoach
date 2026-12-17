"""Trace GPX d'une sortie déjà faite.

Deux usages, une même trace nettoyée :

- le fichier GPX complet (heure, altitude, FC, cadence, puissance) ;
- le parcours à refaire, rangé dans « Mes parcours » (page Navigation).
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import datetime, timedelta, timezone
from xml.sax.saxutils import escape

from opencoach.planning.planned_route import TrackPoint
from opencoach.planning.race_course import haversine_m

STREAM_TYPES = ("latitude", "longitude", "time", "altitude", "heartrate", "cadence", "watts")

_FOOT_HINTS = ("course", "trail", "piste", "marche", "randonn", "run", "walk", "hik")
_FOOT_MAX_SPEED = 12.0
_OTHER_MAX_SPEED = 35.0
# Un saut de moins de 30 m n'est jamais pris pour une position aberrante.
_SPIKE_MIN_M = 30.0
# Nombre de points aberrants de suite avant d'admettre un vrai déplacement.
_SPIKE_LOOKAHEAD = 5
# À l'arrêt, le GPS tourne autour du point : ces points ne font pas de chemin.
_ROUTE_MIN_STEP_M = 4.0
_MIN_ROUTE_M = 100.0


@dataclass(frozen=True, slots=True)
class TrackSample:
    latitude: float
    longitude: float
    seconds: float
    elevation_m: float | None = None
    heart_rate: float | None = None
    cadence: float | None = None
    power: float | None = None


def is_on_foot(sport_type: str | None) -> bool:
    name = (sport_type or "").lower()
    return any(hint in name for hint in _FOOT_HINTS)


def build_samples(streams: Mapping[str, Sequence], *, on_foot: bool) -> list[TrackSample]:
    """Points de la sortie, sans trou ni position aberrante."""

    times = streams.get("time") or ()

    def value(name: str, index: int) -> float | None:
        data = streams.get(name) or ()
        return data[index] if index < len(data) else None

    samples: list[TrackSample] = []
    for index, (latitude, longitude, seconds) in enumerate(
        zip(streams.get("latitude") or (), streams.get("longitude") or (), times)
    ):
        # Sans signal, la montre n'écrit rien ou (0, 0).
        if latitude in (None, 0) or longitude in (None, 0) or seconds is None:
            continue
        if samples and seconds <= samples[-1].seconds:
            continue
        samples.append(
            TrackSample(
                latitude=round(float(latitude), 6),
                longitude=round(float(longitude), 6),
                seconds=float(seconds),
                elevation_m=value("altitude", index),
                heart_rate=value("heartrate", index),
                cadence=value("cadence", index),
                power=value("watts", index),
            )
        )
    return _with_elevations(_without_spikes(samples, _FOOT_MAX_SPEED if on_foot else _OTHER_MAX_SPEED))


def _with_elevations(samples: list[TrackSample]) -> list[TrackSample]:
    """Altitude manquante (premières secondes surtout) reprise du point voisin : sans elle, des applis lisent 0 m."""

    known = next((sample.elevation_m for sample in samples if sample.elevation_m is not None), None)
    if known is None:
        return samples
    filled = []
    for sample in samples:
        if sample.elevation_m is None:
            sample = replace(sample, elevation_m=known)
        known = sample.elevation_m
        filled.append(sample)
    return filled


def _reachable(start: TrackSample, end: TrackSample, max_speed: float) -> bool:
    distance = haversine_m(start.latitude, start.longitude, end.latitude, end.longitude)
    return distance <= max(_SPIKE_MIN_M, max_speed * (end.seconds - start.seconds))


def _without_spikes(samples: list[TrackSample], max_speed: float) -> list[TrackSample]:
    """Retire un point trop loin si la trace revient juste après."""

    kept = samples[:1]
    for index, sample in enumerate(samples[1:], start=1):
        if not _reachable(kept[-1], sample, max_speed) and any(
            _reachable(kept[-1], later, max_speed)
            for later in samples[index + 1 : index + 1 + _SPIKE_LOOKAHEAD]
        ):
            continue
        kept.append(sample)
    return kept


def route_track(samples: Sequence[TrackSample]) -> list[TrackPoint]:
    """Le chemin seul : ni les pauses, ni le tremblement du GPS à l'arrêt."""

    track: list[TrackPoint] = []
    for sample in samples:
        if track and haversine_m(*track[-1][:2], sample.latitude, sample.longitude) < _ROUTE_MIN_STEP_M:
            continue
        track.append((sample.latitude, sample.longitude, sample.elevation_m))
    length = sum(haversine_m(*start[:2], *end[:2]) for start, end in zip(track, track[1:]))
    return track if length >= _MIN_ROUTE_M else []


def build_activity_gpx(
    name: str,
    samples: Sequence[TrackSample],
    *,
    start_at: datetime,
    sport_type: str | None,
) -> str:
    """GPX 1.1 complet, avec les mesures au format Garmin lu par Strava, COROS…"""

    start = start_at.replace(tzinfo=timezone.utc) if start_at.tzinfo is None else start_at.astimezone(timezone.utc)
    # À pied, ce format compte les tours d'une seule jambe.
    cadence_divisor = 2 if is_on_foot(sport_type) else 1
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="OpenCoach" xmlns="http://www.topografix.com/GPX/1/1"'
        ' xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"'
        ' xmlns:pwr="http://www.garmin.com/xmlschemas/PowerExtension/v1">',
        f"  <metadata><name>{escape(name)}</name><time>{_stamp(start, 0)}</time></metadata>",
        f"  <trk><name>{escape(name)}</name>"
        + (f"<type>{escape(sport_type)}</type>" if sport_type else "")
        + "<trkseg>",
    ]
    for sample in samples:
        inner = f"<ele>{sample.elevation_m:.1f}</ele>" if sample.elevation_m is not None else ""
        inner += f"<time>{_stamp(start, sample.seconds)}</time>"
        measures = ""
        if sample.heart_rate:
            measures += f"<gpxtpx:hr>{sample.heart_rate:.0f}</gpxtpx:hr>"
        if sample.cadence is not None:
            measures += f"<gpxtpx:cad>{sample.cadence / cadence_divisor:.0f}</gpxtpx:cad>"
        extensions = f"<gpxtpx:TrackPointExtension>{measures}</gpxtpx:TrackPointExtension>" if measures else ""
        if sample.power is not None:
            extensions = f"<pwr:PowerInWatts>{sample.power:.0f}</pwr:PowerInWatts>" + extensions
        if extensions:
            inner += f"<extensions>{extensions}</extensions>"
        lines.append(f'    <trkpt lat="{sample.latitude:.6f}" lon="{sample.longitude:.6f}">{inner}</trkpt>')
    lines += ["  </trkseg></trk>", "</gpx>"]
    return "\n".join(lines) + "\n"


def _stamp(start: datetime, seconds: float) -> str:
    return (start + timedelta(seconds=round(seconds))).strftime("%Y-%m-%dT%H:%M:%SZ")
