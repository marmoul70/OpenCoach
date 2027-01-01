"""Persistance des semaines générées par le coach OpenCoach."""

from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass, replace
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
from opencoach.planning.sessions.athlete_swap import (
    MOVE_MARKER,
    is_athlete_move,
    is_athlete_swap,
    is_athlete_warmup,
    with_athlete_warmup,
)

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
                training_focus=getattr(envelope, "training_focus", None),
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

        # Semaine réduite par l'athlète : son temps disponible passe avant les
        # dates qu'il avait choisies (une séance retirée n'a plus de date).
        reader = getattr(self.weekly_plan_repository, "get_plan_for_week", None)
        current_plan = (
            reader(athlete_profile_id, week.week_start) if reader is not None else None
        )
        reduced = (
            current_plan is not None
            and getattr(current_plan, "volume_decision", None) == "reduced"
        )

        # Semaine refaite à la demande de l'athlète (volume) : le plan du coach
        # passe d'abord ; une séance déplacée est reprise par la séance du même
        # type (son jour gardé si possible), sinon retirée.
        redo = reduced or VOLUME_CHANGE.get()
        adoptions = (
            _plan_adoptions(week, existing_sessions, generated_planning_keys)
            if redo
            else {}
        )

        _remove_obsolete_generated_sessions(
            repository=self.repository,
            reduced_week=redo,
            keep_ids={session.id for session in adoptions.values()},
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

            if existing is None:
                existing = adoptions.get(planning_key)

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
            # Semaine réduite ou remise en entier : une séance déplacée garde sa
            # date, mais prend la durée recalculée pour le temps choisi.
            # Si le coach a besoin de ce jour pour une autre séance, elle
            # reprend la place prévue par le coach : jamais deux séances
            # de course le même jour.
            redo_move = (
                redo
                and existing is not None
                and is_athlete_move(existing)
                and not is_athlete_swap(existing)
            )
            release_move = redo_move and _day_needed_elsewhere(
                week.sessions, generated, existing.date
            )
            keep_date_only = redo_move and not release_move
            # Échauffement allongé et validé par l'athlète (séance de côte) : la
            # séance est gardée telle quelle ; refaite à sa demande (« Pas le
            # temps »), elle est recalculée mais garde l'échauffement validé.
            redo_warmup = (
                redo
                and existing is not None
                and is_athlete_warmup(existing)
                and not is_athlete_swap(existing)
            )
            if existing is not None and (
                is_athlete_swap(existing)
                or (is_athlete_move(existing) and not redo_move)
                or (is_athlete_warmup(existing) and not redo_warmup)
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

            if keep_date_only:
                mapped = _at_athlete_date(mapped, existing)
            if redo_warmup:
                mapped = with_athlete_warmup(mapped, existing)

            if existing is None and not redo and _duplicates_athlete_move(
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

def _plan_adoptions(week, existing_sessions, generated_planning_keys) -> dict:
    """Créneau du nouveau plan → séance déplacée du même type à reprendre."""

    by_key = {session.planning_key for session in existing_sessions}
    orphans = sorted(
        (
            session
            for session in existing_sessions
            if session.status == "planned"
            and is_athlete_move(session)
            and not is_athlete_swap(session)
            and session.planning_key not in generated_planning_keys
        ),
        key=lambda session: session.date,
    )
    adoptions: dict = {}
    for generated in week.sessions:
        key = build_planning_key(week_start=week.week_start, slot_id=generated.slot_id)
        if key in by_key:
            continue
        session_type = generated_session_to_training_session(
            generated, planning_key=key, existing_id=None
        ).type
        match = next((s for s in orphans if s.type == session_type), None)
        if match is not None:
            orphans.remove(match)
            adoptions[key] = match
    return adoptions


def _is_strength(slot_id: str) -> bool:
    return "strength" in slot_id


def _day_needed_elsewhere(sessions, generated, day: date) -> bool:
    """Une autre séance de course du plan tombe le jour choisi par l'athlète."""

    if _is_strength(generated.slot_id):
        return False
    return any(
        other.date == day
        and other.slot_id != generated.slot_id
        and not _is_strength(other.slot_id)
        for other in sessions
    )


# Posé par « Pas le temps de tout faire ? » pendant que la semaine est refaite.
VOLUME_CHANGE: ContextVar[bool] = ContextVar("volume_change", default=False)


def _at_athlete_date(
    mapped: TrainingSession,
    existing: TrainingSession,
) -> TrainingSession:
    """Contenu recalculé, posé au jour choisi par l'athlète (repère gardé)."""

    marker = (existing.prescription or {}).get(MOVE_MARKER)
    prescription = dict(mapped.prescription or {})
    if marker is not None:
        prescription = {MOVE_MARKER: marker, **prescription}
    return replace(
        mapped,
        date=existing.date,
        prescription=prescription,
        coros_workout_id=existing.coros_workout_id,
        coros_sync_status=existing.coros_sync_status,
    )


def _remove_obsolete_generated_sessions(
    *,
    repository: TrainingSessionRepository,
    athlete_profile_id: UUID,
    existing_sessions: list[
        TrainingSession
    ],
    generated_planning_keys: set[str],
    reconcile_from_date: date | None = None,
    reduced_week: bool = False,
    keep_ids: set | None = None,
) -> None:
    """Supprime les anciennes séances générées devenues obsolètes.

    Seules les séances encore planifiées, sans activité liée et
    possédant une identité OpenCoach peuvent être supprimées
    automatiquement.

    Les séances manuelles, réalisées ou liées à une activité sont
    toujours conservées.
    """

    for session in existing_sessions:
        if keep_ids and session.id in keep_ids:
            continue
        # Conserver les séances référencées dans le calendrier COROS :
        # l'API actuelle ne propose pas de suppression distante confirmée.
        # Leur retirer l'identifiant local créerait une copie orpheline.
        # Semaine réduite par l'athlète : elle est annulée (à retirer de la
        # montre, comme toute annulation) pour tenir dans son temps.
        on_watch = session.coros_workout_id is not None or session.coros_sync_status in {
            "pending",
            "synced",
            "unknown",
        }
        if on_watch and not reduced_week:
            continue

        if (
            reconcile_from_date is not None
            and session.date
            < reconcile_from_date
        ):
            continue

        if session.planning_key is None:
            continue
        if (is_athlete_move(session) or is_athlete_warmup(session)) and not reduced_week:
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

        if on_watch:
            repository.save_session(
                athlete_profile_id,
                replace(session, status="skipped"),
            )
            continue

        repository.delete_session(
            athlete_profile_id,
            session.id,
        )
