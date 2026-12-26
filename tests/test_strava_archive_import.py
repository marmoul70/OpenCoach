"""Sorties d'une archive Strava : fichiers GPX, TCX, FIT, compressés ou non."""

import gzip
from datetime import datetime, timedelta

import pytest
from sqlalchemy import select

from opencoach.database.models import Activity, ActivityStream
from opencoach.integrations.fit_file import FitFileError
from opencoach.integrations.track_file import read_gpx_activity, read_tcx_activity
from opencoach.services.fit_import import import_activity_file, strava_sport_label
from test_fit_import import _db, _fit

START = datetime(2026, 6, 14, 6, 0)


def _gpx(start=START, points=121, step_s=10, kind="running") -> bytes:
    rows = []
    for index in range(points):
        moment = (start + timedelta(seconds=index * step_s)).strftime("%Y-%m-%dT%H:%M:%SZ")
        # ~30 m tous les 10 s vers le nord, montée de 1 m par point.
        rows.append(
            f'<trkpt lat="{45 + index * 0.00027:.6f}" lon="6.000000"><ele>{500 + index}</ele>'
            f"<time>{moment}</time><extensions><gpxtpx:TrackPointExtension>"
            f"<gpxtpx:hr>{140 + index % 10}</gpxtpx:hr><gpxtpx:cad>85</gpxtpx:cad>"
            "</gpxtpx:TrackPointExtension></extensions></trkpt>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<gpx creator="StravaGPX" version="1.1" xmlns="http://www.topografix.com/GPX/1/1" '
        'xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">'
        f"<trk><name>Sortie</name><type>{kind}</type><trkseg>{''.join(rows)}</trkseg></trk></gpx>"
    ).encode()


def _tcx(start=START) -> bytes:
    rows = []
    for index in range(61):
        moment = (start + timedelta(seconds=index * 10)).strftime("%Y-%m-%dT%H:%M:%SZ")
        rows.append(
            f"<Trackpoint><Time>{moment}</Time><DistanceMeters>{index * 30.0}</DistanceMeters>"
            f"<AltitudeMeters>{300 + index}</AltitudeMeters>"
            f"<HeartRateBpm><Value>{150}</Value></HeartRateBpm></Trackpoint>"
        )
    return (
        '<?xml version="1.0"?><TrainingCenterDatabase '
        'xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">'
        f'<Activities><Activity Sport="Running"><Lap><Track>{"".join(rows)}</Track></Lap></Activity>'
        "</Activities></TrainingCenterDatabase>"
    ).encode()


def test_lecture_gpx_resume_et_flux():
    activity = read_gpx_activity(_gpx(), "x")
    assert activity.start_at == START
    assert activity.elapsed_time_seconds == 1200
    assert 3500 < activity.distance_m < 3700
    assert activity.elevation_gain_m == 120
    assert activity.average_heart_rate is not None
    assert activity.average_cadence == 170  # pas par pied doublés en course
    assert activity.detail.streams.latitude is not None


def test_lecture_tcx():
    activity = read_tcx_activity(_tcx(), "y")
    assert activity.distance_m == 1800.0
    assert activity.elapsed_time_seconds == 600
    assert activity.average_heart_rate == 150
    assert activity.sport_type == "Course extérieure"


def test_import_archive_gz_avec_nom_et_sport_de_strava():
    db, profile = _db()
    result = import_activity_file(
        db,
        profile.id,
        gzip.compress(_gpx()),
        file_name="activities/123456.gpx.gz",
        name="Trail du lac",
        sport="Trail Run",
        source="Archive Strava",
    )
    activity = result.activity
    assert result.created
    assert activity.name == "Trail du lac"
    assert activity.sport_type == "Trail"
    assert activity.source == "Archive Strava"
    streams = db.scalars(select(ActivityStream.stream_type).where(ActivityStream.activity_id == activity.id)).all()
    assert {"time", "distance", "heartrate", "altitude"} <= set(streams)

    # Même sortie (TCX converti) à la même heure : réutilisée, pas dupliquée.
    again = import_activity_file(db, profile.id, _tcx(), file_name="activities/123456.tcx")
    assert not again.created and again.activity.id == activity.id

    fit = import_activity_file(db, profile.id, gzip.compress(_fit()), file_name="activities/9.fit.gz")
    assert fit.created
    assert len(db.scalars(select(Activity)).all()) == 2


def test_formats_refuses():
    db, profile = _db()
    with pytest.raises(FitFileError):
        import_activity_file(db, profile.id, b"photo", file_name="media/photo.jpg")
    with pytest.raises(FitFileError):
        import_activity_file(db, profile.id, b'<!DOCTYPE x [<!ENTITY a "b">]><gpx/>', file_name="a.gpx")


def test_libelles_de_sport_strava_en_francais_et_anglais():
    assert strava_sport_label("Course à pied") == "Course extérieure"
    assert strava_sport_label("Run") == "Course extérieure"
    assert strava_sport_label("Randonnée") == "Randonnée"
    assert strava_sport_label("Inconnu") is None


def test_nom_lu_dans_le_fichier_sinon_sport_et_heure():
    db, profile = _db()
    # Nom de la piste GPX, traduit ; le numéro du fichier n'est jamais un nom.
    named = _gpx().replace(b"<name>Sortie</name>", b"<name>Morning Run</name>")
    first = import_activity_file(db, profile.id, named, file_name="98765.gpx")
    assert first.activity.name == "Course du matin"
    # TCX sans nom, fichier numéroté : sport et heure (6 h UTC = 8 h à Paris en juin).
    later = START + timedelta(hours=8)
    second = import_activity_file(db, profile.id, _tcx(later), file_name="12345.tcx")
    assert second.activity.name == "Course de l'après-midi"
