"""Tests de terrain : programmer, lire le résultat, l'appliquer après validation.

Programmer crée une séance « en plus » (sans ``planning_key`` : le programme ne la
touche pas) de type ``physiological_test``, avec une prescription que la fiche de
séance et l'envoi COROS savent lire. Le résultat se lit dans la sortie associée ;
l'appliquer met à jour le profil et garde la mesure dans l'historique
(``source="field_test"``). Rien n'est jamais appliqué sans l'athlète.
"""

from __future__ import annotations

from datetime import date
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.field_tests import (
    TEST_TYPE,
    FieldTestResult,
    build_description,
    build_prescription,
    field_test,
    read_result,
)

APPLIED_MARKER = "field_test_applied"


class FieldTestError(ValueError):
    pass


def schedule_field_test(db: Session, athlete_profile_id: UUID, *, key: str, day: date) -> UUID:
    from opencoach.database.repositories import SqlTrainingSessionRepository
    from opencoach.models import TrainingSession

    test = field_test(key)
    if test is None:
        raise FieldTestError("Test inconnu.")
    session = TrainingSession(
        id=None, date=day, type=TEST_TYPE, sport_type="Run", title=test.title,
        description=build_description(test), duration_minutes=test.total_minutes,
        intensity="hard", status="planned", prescription=build_prescription(test),
    )
    created = SqlTrainingSessionRepository(db).save_session(athlete_profile_id, session)
    return created.id


def _session_row(db: Session, athlete_profile_id: UUID, session_id: UUID):
    from opencoach.database.models import TrainingSession as SessionModel

    row = db.get(SessionModel, session_id)
    if row is None or row.athlete_profile_id != athlete_profile_id:
        raise FieldTestError("Séance introuvable.")
    return row


def _streams(db: Session, activity_id: UUID) -> dict[str, list]:
    from opencoach.database.models.activity_detail import ActivityStream

    rows = db.execute(
        select(ActivityStream.stream_type, ActivityStream.data).where(
            ActivityStream.activity_id == activity_id,
            ActivityStream.stream_type.in_(("time", "distance", "heartrate")),
        )
    ).all()
    return {kind: list(data or ()) for kind, data in rows}


def _clean(streams: dict[str, list]) -> tuple[list[float], list[float], list[float] | None]:
    times, distances, hearts = [], [], []
    raw_hr = streams.get("heartrate")
    has_hr = raw_hr is not None and len(raw_hr) == len(streams.get("time", []))
    for index, (moment, distance) in enumerate(zip(streams.get("time", []), streams.get("distance", []))):
        if moment is None or distance is None:
            continue
        times.append(float(moment))
        distances.append(float(distance))
        if has_hr:
            value = raw_hr[index]
            hearts.append(float(value) if value is not None else 0.0)
    return times, distances, hearts if has_hr else None


def field_test_status(db: Session, athlete_profile_id: UUID, session_id: UUID) -> dict:
    """État du test d'une séance : à faire, sortie à associer, résultat (et s'il est appliqué)."""
    from opencoach.database.models import AthleteProfile

    row = _session_row(db, athlete_profile_id, session_id)
    key = (row.prescription or {}).get("field_test")
    test = field_test(key) if key else None
    if row.type != TEST_TYPE or test is None:
        raise FieldTestError("Cette séance n'est pas un test.")
    profile = db.get(AthleteProfile, athlete_profile_id)
    base = {
        "test": test.key, "title": test.title, "metric": test.metric,
        "current_vma_kmh": profile.vma if profile else None,
        "current_threshold_heart_rate": profile.threshold_heart_rate_2 if profile else None,
        "applied": bool((row.prescription or {}).get(APPLIED_MARKER)),
    }
    if row.activity_id is None:
        return {**base, "status": "waiting_activity"}
    times, distances, hearts = _clean(_streams(db, row.activity_id))
    result = read_result(test.key, times=times, distances=distances, heart_rates=hearts)
    if result is None:
        return {**base, "status": "unreadable"}
    return {**base, "status": "result", "result": _result_payload(result)}


def _result_payload(result: FieldTestResult) -> dict:
    return {
        "vma_kmh": result.vma_kmh,
        "threshold_heart_rate": result.threshold_heart_rate,
        "threshold_pace_seconds_per_km": result.threshold_pace_seconds_per_km,
        "distance_m": result.distance_m,
    }


def apply_field_test(db: Session, athlete_profile_id: UUID, session_id: UUID) -> dict:
    from opencoach.database.models import AthleteProfile, PhysiologicalMeasurement

    status = field_test_status(db, athlete_profile_id, session_id)
    if status["status"] != "result":
        raise FieldTestError("Pas encore de résultat à appliquer.")
    if status["applied"]:
        raise FieldTestError("Ce résultat est déjà appliqué.")
    row = _session_row(db, athlete_profile_id, session_id)
    profile = db.get(AthleteProfile, athlete_profile_id)
    result = status["result"]
    test = field_test(status["test"])
    day = row.date
    if test.key == "half_cooper":
        before = profile.vma
        profile.vma = result["vma_kmh"]
        _measure(db, PhysiologicalMeasurement, athlete_profile_id, "vma", result["vma_kmh"], day, test.title, before)
    else:
        if result["threshold_heart_rate"] is None:
            raise FieldTestError("La FC n'a pas été enregistrée pendant le test.")
        before = profile.threshold_heart_rate_2
        profile.threshold_heart_rate_2 = result["threshold_heart_rate"]
        _measure(
            db, PhysiologicalMeasurement, athlete_profile_id, "threshold_heart_rate_2",
            result["threshold_heart_rate"], day, test.title, before,
        )
    row.prescription = {**(row.prescription or {}), APPLIED_MARKER: True}
    db.commit()
    return field_test_status(db, athlete_profile_id, session_id)


def _measure(db, model, athlete_profile_id, metric, value, day, protocol, before) -> None:
    db.add(model(
        athlete_profile_id=athlete_profile_id, metric=metric, value=value, measured_at=day,
        protocol=protocol, source="field_test", confidence="high",
        notes=f"Test de terrain validé (avant : {before:g})." if before else "Test de terrain validé.",
    ))
