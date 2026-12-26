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
    ProfileValues,
    build_description,
    build_prescription,
    field_test,
    profile_update,
    read_result,
)
from opencoach.physiology.threshold_suggestion import _zone_max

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
    update = profile_update(test.key, result, _profile_values(db, profile)) if profile else None
    return {
        **base, "status": "result", "result": _result_payload(result),
        # Ce que la validation changera dans le profil, ligne par ligne.
        "changes": list(update.lines) if update else [],
    }


def _profile_values(db: Session, profile) -> ProfileValues:
    from opencoach.database.models import PhysiologicalMeasurement

    source = db.scalar(
        select(PhysiologicalMeasurement.source)
        .where(
            PhysiologicalMeasurement.athlete_profile_id == profile.id,
            PhysiologicalMeasurement.metric == "threshold_heart_rate_1",
        )
        .order_by(PhysiologicalMeasurement.measured_at.desc(), PhysiologicalMeasurement.id.desc())
        .limit(1)
    )
    return ProfileValues(
        vma=profile.vma, max_heart_rate=profile.max_heart_rate, resting_heart_rate=profile.resting_heart_rate,
        threshold_heart_rate_1=profile.threshold_heart_rate_1, threshold_heart_rate_2=profile.threshold_heart_rate_2,
        zones=_zone_max(profile.heart_rate_zones), threshold_1_estimated=source in {"estimated", "field_test"},
    )


def _result_payload(result: FieldTestResult) -> dict:
    return {
        "vma_kmh": result.vma_kmh,
        "threshold_heart_rate": result.threshold_heart_rate,
        "threshold_pace_seconds_per_km": result.threshold_pace_seconds_per_km,
        "distance_m": result.distance_m,
        "max_heart_rate": result.max_heart_rate,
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
    test = field_test(status["test"])
    if test.key != "half_cooper" and status["result"]["threshold_heart_rate"] is None:
        raise FieldTestError("La FC n'a pas été enregistrée pendant le test.")
    times, distances, hearts = _clean(_streams(db, row.activity_id))
    result = read_result(test.key, times=times, distances=distances, heart_rates=hearts)
    update = profile_update(test.key, result, _profile_values(db, profile))
    day = row.date

    def write(metric: str, value, *, estimated: bool = False) -> None:
        before = getattr(profile, metric)
        setattr(profile, metric, value)
        _measure(db, PhysiologicalMeasurement, athlete_profile_id, metric, value, day, test.title, before, estimated=estimated)

    if update.vma is not None:
        write("vma", update.vma)
    if update.max_heart_rate is not None:
        write("max_heart_rate", update.max_heart_rate)
    if update.threshold_heart_rate_2 is not None:
        write("threshold_heart_rate_2", update.threshold_heart_rate_2, estimated=update.threshold_2_estimated)
    if update.threshold_heart_rate_1 is not None:
        write("threshold_heart_rate_1", update.threshold_heart_rate_1, estimated=update.threshold_1_estimated)
    if update.zones is not None:
        profile.heart_rate_zones = {name: {"max_bpm": value} for name, value in update.zones.items()}
    row.prescription = {**(row.prescription or {}), APPLIED_MARKER: True}
    db.commit()
    return field_test_status(db, athlete_profile_id, session_id)


def _measure(db, model, athlete_profile_id, metric, value, day, protocol, before, *, estimated: bool = False) -> None:
    if estimated:
        notes = "Estimé d'après la FC max du test : le test de seuil le précisera."
    else:
        notes = f"Test de terrain validé (avant : {before:g})." if before else "Test de terrain validé."
    db.add(model(
        athlete_profile_id=athlete_profile_id, metric=metric, value=float(value), measured_at=day,
        protocol=protocol, source="estimated" if estimated else "field_test",
        confidence="low" if estimated else "high", notes=notes,
    ))
