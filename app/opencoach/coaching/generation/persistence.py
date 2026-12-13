"""Persistance des semaines générées par le coach OpenCoach."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from uuid import UUID

from opencoach.database.repositories.training_session import (
    TrainingSessionRepository,
)
from opencoach.database.repositories.weekly_training_plan import (
    WeeklyTrainingPlanRepository,
)
from opencoach.models import (
    WeeklyTrainingPlan,
)
from opencoach.models import (
    TrainingSession,
)
from opencoach.planning.sessions.prescription.integrity import (
    TrainingSessionPrescriptionIntegrityError,
    validate_training_session_prescription,
)

from .mapper import (
    generated_session_to_training_session,
)
from opencoach.planning.sessions.athlete_swap import is_athlete_move, is_athlete_swap

from .models import (
    GeneratedTrainingWeek,
)
from .identity import (
    build_planning_key,
)

class WeeklyTrainingPersistenceError(
    RuntimeError
):
    """Erreur métier de persistance d'une semaine générée."""


class ExistingTrainingSessionConflictError(
    WeeklyTrainingPersistenceError
):
    """Une séance existante ne peut pas être remplacée automatiquement."""


@dataclass(slots=True)
class WeeklyTrainingPersistenceService:
    """Persiste une semaine générée sans créer de doublons."""

    repository: TrainingSessionRepository
    weekly_plan_repository: WeeklyTrainingPlanRepository

    def persist(
        self,
        *,
        athlete_profile_id: UUID,
        week: GeneratedTrainingWeek,
        envelope,
        reconcile_from_date: date | None = None,
    ) -> tuple[
        TrainingSession,
        ...,
    ]:
        """Crée ou actualise les séances planifiées de la semaine."""

        self.weekly_plan_repository.save_plan(
            WeeklyTrainingPlan(
                id=None,
                athlete_profile_id=(
                    athlete_profile_id
                ),
                week_start=envelope.week_start,
                week_end=envelope.week_end,
                phase=str(
                    envelope.phase.value
                    if hasattr(
                        envelope.phase,
                        "value",
                    )
                    else envelope.phase
                ),
                week_type=str(
                    envelope.week_type.value
                    if hasattr(
                        envelope.week_type,
                        "value",
                    )
                    else envelope.week_type
                ),
                phase_week_index=(
                    envelope.phase_week_index
                ),
                target_load=(
                    envelope.target_load
                ),
                load_min=(
                    envelope.load_min
                ),
                load_max=(
                    envelope.load_max
                ),
                reference_duration_minutes=(
                    envelope.reference_duration_minutes
                ),
                target_duration_minutes=(
                    envelope.target_duration_minutes
                ),
                long_endurance_reference_minutes=(
                    envelope.long_endurance_reference_minutes
                ),
                schedule_pressure=str(
                    envelope.schedule_pressure.value
                    if hasattr(
                        envelope.schedule_pressure,
                        "value",
                    )
                    else envelope.schedule_pressure
                ),
                athlete_schedule_constrained=(
                    envelope.athlete_schedule_constrained
                ),
            )
        )

        existing_sessions = (
            self.repository
            .list_sessions_between(
                athlete_profile_id,
                week.week_start,
                week.week_end,
            )
        )

        generated_planning_keys = {
            build_planning_key(
                week_start=week.week_start,
                slot_id=generated.slot_id,
            )
            for generated in week.sessions
            # Créneau recalculé sur un jour déjà passé : il ne sera pas écrit,
            # la séance qu'il remplace ne doit pas rester en double.
            if reconcile_from_date is None
            or generated.date >= reconcile_from_date
        }

        _remove_obsolete_generated_sessions(
            repository=self.repository,
            athlete_profile_id=(
                athlete_profile_id
            ),
            existing_sessions=(
                existing_sessions
            ),
            generated_planning_keys=(
                generated_planning_keys
            ),
            reconcile_from_date=(
                reconcile_from_date
            ),
        )

        # Séances de cette semaine déplacées par l'athlète dans une semaine
        # voisine : ne pas les recréer ici.
        moved_elsewhere = {
            session.planning_key
            for session in self.repository.list_sessions_between(
                athlete_profile_id,
                week.week_start - timedelta(days=7),
                week.week_end + timedelta(days=7),
            )
            if is_athlete_move(session)
            and not week.week_start <= session.date <= week.week_end
        }

        persisted: list[
            TrainingSession
        ] = []

        for generated in week.sessions:
            if (
                reconcile_from_date is not None
                and generated.date
                < reconcile_from_date
            ):
                continue

            planning_key = build_planning_key(
                week_start=week.week_start,
                slot_id=generated.slot_id,
            )

            if planning_key in moved_elsewhere:
                continue

            existing = _find_existing_session(
                sessions=existing_sessions,
                planning_key=planning_key,
            )

            if (
                existing is not None
                and reconcile_from_date is not None
                and existing.date
                < reconcile_from_date
            ):
                continue

            # Annulée par l'athlète, ou déjà faite quand la semaine est
            # recalculée en cours de route : on n'y revient pas.
            if existing is not None and (
                existing.status == "skipped"
                or (
                    existing.status != "planned"
                    and reconcile_from_date is not None
                )
            ):
                continue

            if (
                existing is not None
                and existing.status != "planned"
            ):
                raise (
                    ExistingTrainingSessionConflictError(
                        (
                            "Une séance existe déjà le "
                            f"{generated.date.isoformat()} "
                            f"avec le statut "
                            f"'{existing.status}'."
                        )
                    )
                )

            # Séance échangée ou déplacée par l'athlète : son choix est conservé.
            if existing is not None and (
                is_athlete_swap(existing) or is_athlete_move(existing)
            ):
                persisted.append(existing)
                continue

            mapped = (
                generated_session_to_training_session(
                    generated,
                    planning_key=planning_key,
                    existing_id=(
                        existing.id
                        if existing is not None
                        else None
                    ),
                )
            )

            if existing is None and _duplicates_athlete_move(
                mapped,
                existing_sessions=existing_sessions,
                generated_planning_keys=generated_planning_keys,
            ):
                continue

            try:
                validate_training_session_prescription(
                    mapped
                )

            except TrainingSessionPrescriptionIntegrityError as exc:
                raise WeeklyTrainingPersistenceError(
                    "La séance générée possède une "
                    "prescription incohérente."
                ) from exc

            saved = (
                self.repository
                .save_session(
                    athlete_profile_id,
                    mapped,
                )
            )

            persisted.append(
                saved
            )

        return tuple(
            persisted
        )


def _duplicates_athlete_move(
    generated: TrainingSession,
    *,
    existing_sessions: list[TrainingSession],
    generated_planning_keys: set[str],
) -> bool:
    """La semaine refaite doublerait une séance déplacée par l'athlète.

    Quand la phase change (course ajoutée, semaine réduite), les créneaux
    changent d'identité : la sortie longue déplacée resterait, et une seconde
    viendrait s'y ajouter. Deux courses le même jour sont évitées aussi.
    """

    def is_run(session_type: str) -> bool:
        return not session_type.startswith("strength")

    return any(
        is_athlete_move(session)
        and session.status == "planned"
        and session.planning_key not in generated_planning_keys
        and (
            session.type == generated.type
            or (
                session.date == generated.date
                and is_run(session.type)
                and is_run(generated.type)
            )
        )
        for session in existing_sessions
    )


def _find_existing_session(
    *,
    sessions: list[
        TrainingSession
    ],
    planning_key: str,
) -> TrainingSession | None:
    """Recherche une séance générée par son identité stable."""

    matching = [
        session
        for session in sessions
        if (
            session.planning_key
            == planning_key
        )
    ]

    if len(
        matching
    ) > 1:
        raise WeeklyTrainingPersistenceError(
            (
                "Plusieurs séances utilisent la clé "
                f"'{planning_key}'."
            )
        )

    if not matching:
        return None

    return matching[0]

def _remove_obsolete_generated_sessions(
    *,
    repository: TrainingSessionRepository,
    athlete_profile_id: UUID,
    existing_sessions: list[
        TrainingSession
    ],
    generated_planning_keys: set[str],
    reconcile_from_date: date | None = None,
) -> None:
    """Supprime les anciennes séances générées devenues obsolètes.

    Seules les séances encore planifiées, sans activité liée et
    possédant une identité OpenCoach peuvent être supprimées
    automatiquement.

    Les séances manuelles, réalisées ou liées à une activité sont
    toujours conservées.
    """

    for session in existing_sessions:
        # Conserver les séances référencées dans le calendrier COROS :
        # l'API actuelle ne propose pas de suppression distante confirmée.
        # Leur retirer l'identifiant local créerait une copie orpheline.
        if session.coros_workout_id is not None or session.coros_sync_status in {
            "pending",
            "synced",
            "unknown",
        }:
            continue

        if (
            reconcile_from_date is not None
            and session.date
            < reconcile_from_date
        ):
            continue

        if session.planning_key is None or is_athlete_move(session):
            continue

        if session.status != "planned":
            continue

        if session.activity_id is not None:
            continue

        if (
            session.planning_key
            in generated_planning_keys
        ):
            continue

        if session.id is None:
            raise WeeklyTrainingPersistenceError(
                "Une séance existante sans identifiant "
                "ne peut pas être réconciliée."
            )

        repository.delete_session(
            athlete_profile_id,
            session.id,
        )
