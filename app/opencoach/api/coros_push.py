"""Envoi d'une séance vers le calendrier COROS, étape par étape.

Ordre à respecter : contrôles sans réseau (``prepare``), calendrier et contenu COROS
relus, réservation atomique, envoi, identifiant retrouvé, état enregistré (``send``).
COROS peut créer la séance puis perdre sa réponse : dans le doute, rien n'est recréé
sans que le calendrier ait été relu.
"""

from __future__ import annotations

import json
import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any, NoReturn
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import IntegrationConnection
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.integrations.coros.client import CorosMcpClient
from opencoach.integrations.coros.errors import (
    CorosMcpAuthenticationError,
    CorosMcpError,
    CorosMcpProtocolError,
    CorosMcpToolError,
)
from opencoach.integrations.coros.workout_mapper import (
    CorosWorkoutMappingError,
    map_training_session_to_coros,
)
from opencoach.integrations.coros.workout_responses import (
    _extract_coros_scheduled_details,
    _extract_coros_scheduled_id,
    _extract_other_coros_workouts,
    _extract_scheduled_workout_records_for_date,
    _extract_standalone_scheduled_workout_records_for_date,
)

logger = logging.getLogger(__name__)

EXPIRED = "La connexion COROS a expiré. Reconnecte ton compte."
CREATE_TOOLS = {"createScheduledWorkout": {"date", "course"}}
UPDATE_TOOLS = {
    "queryScheduledWorkoutDetails": {"date", "idInPlan"},
    "updateScheduledWorkout": {"date", "idInPlan", "course"},
}
ARGUMENT_TYPES = {"date": "string", "idInPlan": "string", "course": "object"}

# Séance du calendrier COROS : identifiant (s'il est donné) et titre.
Record = tuple[str | None, str]


def disable_connection(db: Session, connection: IntegrationConnection) -> None:
    """Connexion refusée par COROS : l'athlète doit la refaire."""
    connection.enabled = False
    connection.config = {**(connection.config or {}), "connected": False}
    db.commit()


class CorosPush:
    """Un envoi : ce qu'on sait de la séance et de sa copie COROS."""

    def __init__(self, db: Session, athlete_profile_id: UUID, session_id: UUID, *, confirmed: bool) -> None:
        self.db = db
        self.repository = SqlTrainingSessionRepository(db)
        self.athlete_profile_id = athlete_profile_id
        self.session_id = session_id
        # L'athlète a vérifié son calendrier : pas de doublon.
        self.confirmed = confirmed
        # La séance COROS connue est mise à jour ; sinon une séance est créée.
        self.is_update = False
        # Jour de l'ancienne copie, à supprimer à la main.
        self.relocate_from: date | None = None
        # Calendrier du jour avant l'envoi.
        self.existing: list[Record] = []
        self.recovery_checked = False
        self.replacement_course: dict[str, Any] = {}

    # --- Avant tout appel à COROS ---

    def prepare(self) -> dict[str, Any] | None:
        """Contrôles sans réseau ; renvoie la réponse si la séance est déjà à jour."""
        session = self.repository.get_session(self.athlete_profile_id, self.session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Séance introuvable.")
        self.session = session
        try:
            self.workout = map_training_session_to_coros(session)
        except CorosWorkoutMappingError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        self.initial_status = session.coros_sync_status
        self.previous_hash = session.coros_payload_hash
        if self.initial_status == "synced":
            # Une séance déplacée dans OpenCoach mais pas dans COROS n'est jamais
            # « déjà à jour », même si son contenu n'a pas changé.
            if (
                session.coros_payload_hash == self.workout.payload_hash
                and session.coros_scheduled_date in (None, session.date)
            ):
                last = session.coros_last_synced_at
                return {
                    "status": "synced",
                    "last_synced_at": last.isoformat() if last else None,
                    "message": "Cette séance est déjà à jour dans ton calendrier COROS.",
                }
            if not session.coros_workout_id:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "La séance est marquée comme synchronisée mais son identifiant COROS "
                        "est absent. Aucune nouvelle séance ne sera créée par sécurité."
                    ),
                )
            self.is_update = True
        elif self.initial_status in {"unknown", "pending", "failed"}:
            # Un échec de mise à jour conserve l'identifiant COROS : la reprise
            # doit actualiser cette séance, jamais en créer une seconde.
            self.is_update = bool(session.coros_workout_id)

        # Pour un envoi ancien, on autorise d'abord la recherche de réconciliation.
        # La confirmation ne sera exigée que si aucune séance existante n'est retrouvée.
        if self.initial_status == "pending" and not _push_is_stale(session.coros_sync_started_at):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Un envoi COROS est encore en cours. Attends sa fin avant "
                    "de relancer cette opération."
                ),
            )
        if self.is_update and self._uncertain and not self.confirmed:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Le résultat de la précédente mise à jour COROS est incertain. "
                    "Confirme la vérification du calendrier avant de réessayer."
                ),
            )
        return None

    @property
    def _uncertain(self) -> bool:
        """Le résultat de l'envoi précédent n'est pas connu."""
        return self.initial_status in {"unknown", "pending"}

    # --- Envoi ---

    def send(
        self, connection: IntegrationConnection, client: CorosMcpClient, tools: list[dict[str, Any]]
    ) -> dict[str, Any]:
        self.connection = connection
        self.client = client
        self.tools = {
            tool["name"]: tool for tool in reversed(tools) if isinstance(tool, dict) and tool.get("name")
        }
        if self._uncertain and not self.is_update:
            self._recover_previous_creation()
        self._follow_moved_session()
        self._check_tools()
        if self.is_update:
            self._load_replacement()
        elif not self.recovery_checked:
            self._read_calendar_before_creation()
        self._refuse_possible_duplicate()
        self._claim()
        result = self._call()
        sent_at = datetime.now(timezone.utc)
        workout_id = _extract_coros_scheduled_id(result)
        if not self.is_update and not workout_id:
            workout_id = self._find_created_id()
        return self._finish(result, workout_id, sent_at)

    # --- Calendrier COROS ---

    def _query_calendar(self) -> dict[str, Any] | None:
        """Calendrier COROS du jour de la séance ; ``None`` si l'outil ne le permet pas."""
        schema = (self.tools.get("queryTrainingSchedule") or {}).get("inputSchema")
        properties = schema.get("properties", {}) if isinstance(schema, dict) else {}
        # COROS attend startDate/endDate ; les autres noms servent aux serveurs plus anciens.
        start_key = _first_key(properties, "startDate", "startDay", "start_date", "start_day")
        end_key = _first_key(properties, "endDate", "endDay", "end_date", "end_day")
        if not start_key or not end_key:
            return None
        day = self.session.date.strftime("%Y%m%d")
        return self.client.call_tool(
            "queryTrainingSchedule",
            {key: int(day) if _type_of(properties, key) == "integer" else day for key in (start_key, end_key)},
        )

    def _records(self, calendar: dict[str, Any]) -> list[Record]:
        return _extract_scheduled_workout_records_for_date(calendar, self.session.date, date_scoped=True)

    def _same_title(self, name: str) -> bool:
        return name.strip().casefold() == self.session.title.strip().casefold()

    def _recover_previous_creation(self) -> None:
        """Création peut-être acceptée par COROS alors que sa réponse s'est perdue.

        Le titre exact est cherché dans le calendrier : s'il y est, son identifiant est
        repris et la séance sera mise à jour au lieu d'être créée une seconde fois.
        """
        try:
            calendar = self._query_calendar()
        except CorosMcpAuthenticationError as exc:
            raise HTTPException(status_code=401, detail=EXPIRED) from exc
        except CorosMcpError as exc:
            raise HTTPException(
                status_code=502,
                detail=(
                    "Impossible de vérifier le calendrier COROS pour "
                    "récupérer une création précédente. Aucun nouvel envoi "
                    "n'a été effectué."
                ),
            ) from exc
        if calendar is None:
            return
        self.recovery_checked = True
        self.existing = self._records(calendar)
        # Contenu reçu (jamais d'identifiants de connexion), pour suivre les variantes du calendrier.
        logger.warning(
            "COROS schedule recovery payload for %s: %s", self.session.date.isoformat(), _readable(calendar)
        )
        if not self.existing:
            raise HTTPException(
                status_code=502,
                detail=(
                    "Le calendrier COROS a répondu, mais OpenCoach ne "
                    "reconnaît aucun enregistrement pour cette date. "
                    "Aucune création n'a été effectuée ; consulte les "
                    "journaux du backend pour le diagnostic."
                ),
            )
        ids = [workout_id for workout_id, name in self.existing if self._same_title(name)]
        if not ids:
            return
        if len(set(ids)) != 1 or not ids[0]:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Une séance portant ce titre existe déjà dans COROS, "
                    "mais son identifiant ne peut pas être déterminé sans "
                    "ambiguïté. Aucun nouvel envoi n'a été effectué."
                ),
            )
        self.session.coros_workout_id = ids[0]
        self.session.coros_scheduled_date = self.session.date
        self.repository.save_session(self.athlete_profile_id, self.session)
        self.is_update = True

    def _follow_moved_session(self) -> None:
        """Séance déplacée dans OpenCoach : COROS ne sait ni déplacer ni supprimer.

        Déjà déplacée dans l'appli COROS (même identifiant au nouveau jour) : mise à jour.
        Sinon elle est créée au nouveau jour, et l'athlète supprime l'ancienne.
        """
        session = self.session
        if not self.is_update or session.coros_scheduled_date in (None, session.date):
            return
        if _scheduled_workout_found(self.client, session.date, session.coros_workout_id):
            session.coros_scheduled_date = session.date
        else:
            self.relocate_from = session.coros_scheduled_date
            self.is_update = False

    def _check_tools(self) -> None:
        """Les outils COROS nécessaires existent et attendent ce qu'OpenCoach envoie."""
        for name, arguments in (UPDATE_TOOLS if self.is_update else CREATE_TOOLS).items():
            tool = self.tools.get(name)
            if tool is None:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"La connexion COROS ne propose pas l'outil {name}. "
                        "Aucune nouvelle séance ne sera créée en remplacement."
                    ),
                )
            schema = tool.get("inputSchema")
            properties = schema.get("properties") if isinstance(schema, dict) else None
            required = schema.get("required") if isinstance(schema, dict) else None
            if (
                not isinstance(properties, dict)
                or not isinstance(required, list)
                or not all(isinstance(key, str) for key in required)
                or not arguments.issubset(required)
            ):
                raise HTTPException(
                    status_code=502,
                    detail=f"Le schéma COROS de {name} est incomplet ou incompatible avec OpenCoach.",
                )
            if any(_type_of(properties, key) != ARGUMENT_TYPES[key] for key in arguments):
                raise HTTPException(
                    status_code=502,
                    detail=(
                        f"Le schéma COROS de {name} définit des types "
                        "d'arguments incompatibles avec OpenCoach."
                    ),
                )

    def _load_replacement(self) -> None:
        """COROS remplace tout le contenu : on part de sa copie, complétée par la prescription."""
        details = self._scheduled_details()
        if details is None:
            raise HTTPException(
                status_code=502,
                detail=(
                    "COROS n'a pas retourné un détail exploitable de la séance. "
                    "Aucune modification n'a été effectuée."
                ),
            )
        if details["editable"] is not True:
            raise HTTPException(
                status_code=409,
                detail=details.get("reason") or "COROS indique que cette séance n'est pas modifiable.",
            )
        course = details.get("course")
        if not isinstance(course, dict):
            raise HTTPException(
                status_code=502,
                detail=(
                    "COROS n'a pas retourné le contenu de la séance à remplacer. "
                    "Aucune modification n'a été effectuée."
                ),
            )
        self.replacement_course = {**course, **self.workout.course}
        self.replacement_course.pop("dayNo", None)
        self.replacement_course.pop("strengthBodypart", None)

    def _scheduled_details(self) -> dict[str, Any] | None:
        session = self.session
        days = list(dict.fromkeys([session.coros_scheduled_date or session.date, session.date]))
        for day in days:
            try:
                result = self.client.call_tool(
                    "queryScheduledWorkoutDetails",
                    {"date": day.strftime("%Y%m%d"), "idInPlan": session.coros_workout_id},
                )
            except CorosMcpAuthenticationError as exc:
                raise HTTPException(status_code=401, detail=EXPIRED) from exc
            except CorosMcpToolError as exc:
                # « Introuvable » peut être une erreur de l'outil quand la séance a déjà été
                # déplacée par une requête dont la réponse s'est perdue : essayer l'autre jour.
                if day != days[-1]:
                    continue
                raise HTTPException(
                    status_code=502,
                    detail=(
                        "Impossible de retrouver la séance COROS aux dates "
                        "connues. Aucune modification n'a été effectuée."
                    ),
                ) from exc
            except CorosMcpError as exc:
                raise HTTPException(
                    status_code=502,
                    detail=(
                        "Impossible de vérifier la séance déjà planifiée dans COROS. "
                        "Aucune modification n'a été effectuée."
                    ),
                ) from exc
            details = _extract_coros_scheduled_details(result)
            if details is not None:
                return details
            # Réponse illisible seulement : gardée pour corriger la lecture.
            logger.warning(
                "Détail de séance COROS illisible pour %s (identifiant connu : %s): %s",
                day.isoformat(),
                bool(session.coros_workout_id),
                _readable(result),
            )
        return None

    def _read_calendar_before_creation(self) -> None:
        try:
            calendar = self._query_calendar()
        except CorosMcpAuthenticationError as exc:
            raise HTTPException(status_code=401, detail=EXPIRED) from exc
        except CorosMcpError as exc:
            raise HTTPException(
                status_code=502,
                detail=(
                    "Impossible de vérifier le calendrier COROS avant l'ajout. "
                    "Aucune séance n'a été envoyée."
                ),
            ) from exc
        if calendar is not None:
            self.existing = self._records(calendar)

    def _refuse_possible_duplicate(self) -> None:
        if not self._uncertain or self.is_update:
            return
        if any(self._same_title(name) for _, name in self.existing):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Une séance portant déjà ce titre est présente dans le "
                    "calendrier COROS, mais son identifiant n'a pas pu être "
                    "récupéré. Aucun nouvel envoi n'a été effectué."
                ),
            )
        # Recréer demande l'accord de l'athlète ET un calendrier relu sans ce titre.
        if self.relocate_from is None and not (self.confirmed and self.recovery_checked):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Le résultat d'un précédent envoi COROS reste incertain. "
                    "Confirme la vérification du calendrier et assure-toi que "
                    "la séance n'existe plus dans COROS avant toute nouvelle "
                    "création."
                ),
            )

    # --- État de la séance dans OpenCoach ---

    def _reload(self, missing: str) -> None:
        """Relit la séance sans réécrire un état périmé."""
        expire_all = getattr(self.db, "expire_all", None)
        if callable(expire_all):
            expire_all()
        session = self.repository.get_session(self.athlete_profile_id, self.session_id)
        if session is None:
            raise HTTPException(status_code=404, detail=missing)
        self.session = session

    def _save_failure(self, status: str, error: str) -> None:
        self.session.coros_sync_status = status
        self.session.coros_sync_started_at = None
        self.session.coros_sync_error = error
        self.repository.save_session(self.athlete_profile_id, self.session)

    def _claim(self) -> None:
        """Réservation atomique : deux requêtes simultanées ne partent jamais toutes les deux."""
        started_at = datetime.now(timezone.utc)
        relocating = self.relocate_from is not None
        if not self.repository.claim_coros_workout_push(
            self.athlete_profile_id,
            self.session_id,
            self.workout.payload_hash,
            started_at,
            allow_uncertain=(self.confirmed or self.is_update),
            allow_synced_update=self.is_update or relocating,
            relocate=relocating,
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Une autre requête a déjà réservé l'envoi de cette séance. "
                    "Actualise la page avant de réessayer."
                ),
            )
        self._reload("Séance introuvable après réservation de l'envoi COROS.")
        # La réservation est une mise à jour SQL directe : l'objet déjà chargé est remis
        # d'accord avec elle, pour ne pas réécrire une ancienne empreinte.
        session = self.session
        session.coros_sync_status = "pending"
        session.coros_sync_started_at = started_at
        session.coros_payload_hash = self.workout.payload_hash
        session.coros_sync_error = None

        # La séance ne doit pas avoir changé entre sa lecture et la réservation.
        try:
            claimed_hash = map_training_session_to_coros(session).payload_hash
        except CorosWorkoutMappingError as exc:
            error = (
                "La séance a changé pendant la préparation de l'envoi. "
                "Corrige ou actualise la séance avant de réessayer."
            )
            self._save_failure("failed", error)
            raise HTTPException(status_code=409, detail=error) from exc
        if claimed_hash != self.workout.payload_hash:
            error = (
                "La séance OpenCoach a été modifiée pendant la préparation. "
                "Aucun contenu n'a été envoyé à COROS ; relance l'envoi."
            )
            self._save_failure("failed", error)
            raise HTTPException(status_code=409, detail=error)

    # --- L'envoi lui-même ---

    def _call(self) -> dict[str, Any]:
        try:
            if self.is_update:
                return self.client.call_tool(
                    "updateScheduledWorkout",
                    {
                        "date": self.workout.date,
                        "idInPlan": self.session.coros_workout_id,
                        "course": self.replacement_course,
                    },
                )
            return self.client.call_tool("createScheduledWorkout", self.workout.as_tool_arguments())
        except CorosMcpAuthenticationError as exc:
            self._refused(
                exc, 401, "La connexion COROS a été refusée. Reconnecte ton compte avant de réessayer."
            )
        except CorosMcpToolError as exc:
            self._refused(exc, 422, str(exc)[:2000])
        except CorosMcpProtocolError as exc:
            self._unconfirmed(exc, "COROS n'a pas confirmé le résultat de l'envoi. ")
        except CorosMcpError as exc:
            self._unconfirmed(exc, "Le résultat de l'envoi est incertain. ")

    def _refused(self, exc: CorosMcpError, status_code: int, error: str) -> NoReturn:
        """COROS a refusé : rien n'a changé chez lui, l'ancienne copie reste la bonne."""
        self._reload("Séance introuvable après l'appel COROS.")
        if self.is_update:
            self.session.coros_payload_hash = self.previous_hash
        self._save_failure("synced" if self.is_update else "failed", error)
        if status_code == 401:
            disable_connection(self.db, self.connection)
        raise HTTPException(status_code=status_code, detail=error) from exc

    def _unconfirmed(self, exc: CorosMcpError, reason: str) -> NoReturn:
        """Réponse perdue : la séance est peut-être dans COROS."""
        error = reason + "Vérifie le calendrier COROS avant toute nouvelle tentative."
        self._reload("Séance introuvable après l'appel COROS.")
        self._save_failure("unknown", error)
        raise HTTPException(status_code=502, detail=error) from exc

    def _find_created_id(self) -> str:
        """COROS confirme parfois la création sans donner l'identifiant : le calendrier le dit."""
        status_code = 502
        workout_id = None
        try:
            calendar = self._query_calendar()
        except CorosMcpAuthenticationError:
            status_code = 401
            error = (
                "La connexion COROS a expiré après la création. "
                "La séance peut être présente dans COROS ; son identifiant "
                "n'a pas pu être récupéré."
            )
        except CorosMcpError:
            error = (
                "COROS a peut-être créé la séance, mais OpenCoach n'a pas "
                "pu relire le calendrier pour récupérer son identifiant."
            )
        else:
            if calendar is None:
                error = (
                    "COROS a créé la séance, mais OpenCoach n'a pas pu récupérer "
                    "son identifiant depuis le calendrier."
                )
            else:
                workout_id, error = self._created_id_in(calendar)
        if workout_id:
            return workout_id
        self._reload("Séance introuvable après l'appel COROS.")
        self._save_failure("unknown", error)
        raise HTTPException(status_code=status_code, detail=error)

    def _created_id_in(self, calendar: dict[str, Any]) -> tuple[str | None, str]:
        """Identifiant apparu depuis l'envoi, ou la raison pour laquelle il reste inconnu.

        Comparer avec le calendrier d'avant écarte les séances de même titre déjà présentes.
        """
        records = self._records(calendar)
        before = {workout_id for workout_id, _ in self.existing if workout_id}
        unidentified_before = any(
            not workout_id and self._same_title(name) for workout_id, name in self.existing
        )
        added = set() if unidentified_before else {
            workout_id
            for workout_id, name in records
            if workout_id and workout_id not in before and self._same_title(name)
        }
        if len(added) == 1:
            return added.pop(), ""
        if added:
            return None, (
                "La séance existe dans le calendrier COROS, mais "
                "plusieurs nouveaux identifiants correspondent au même "
                "titre. La synchronisation reste incertaine."
            )
        if not self.existing:
            # Calendrier d'avant vide ou illisible : seules les séances isolées font foi.
            standalone = {
                workout_id
                for workout_id, name in _extract_standalone_scheduled_workout_records_for_date(
                    calendar, self.session.date
                )
                if self._same_title(name)
            }
            if len(standalone) == 1:
                return standalone.pop(), ""
            if standalone:
                return None, (
                    "La séance existe dans le calendrier COROS, mais "
                    "plusieurs correspondances ou identifiants ambigus "
                    "empêchent de confirmer sa synchronisation."
                )
        elif any(self._same_title(name) for _, name in records):
            return None, (
                "La séance existe dans le calendrier COROS, mais son "
                "nouvel identifiant n'a pas pu être distingué des "
                "séances déjà présentes."
            )
        return None, "COROS a créé la séance, mais son identifiant reste introuvable dans le calendrier."

    # --- Après l'envoi ---

    def _finish(self, result: dict[str, Any], workout_id: str | None, sent_at: datetime) -> dict[str, Any]:
        # Une modification faite pendant l'envoi ne doit pas passer pour synchronisée.
        self._reload("Séance introuvable après l'envoi COROS.")
        session = self.session
        session.coros_workout_id = workout_id or session.coros_workout_id
        session.coros_scheduled_date = datetime.strptime(self.workout.date, "%Y%m%d").date()
        try:
            unchanged = map_training_session_to_coros(session).payload_hash == self.workout.payload_hash
        except CorosWorkoutMappingError:
            unchanged = False
        if not unchanged:
            error = (
                "La séance OpenCoach a été modifiée pendant l'envoi. "
                "COROS a reçu la version précédente ; relance l'envoi pour "
                "mettre à jour la séance existante."
            )
            session.coros_payload_hash = self.workout.payload_hash
            self._save_failure("failed", error)
            raise HTTPException(status_code=409, detail=error)

        session.coros_sync_status = "synced"
        session.coros_sync_started_at = None
        session.coros_last_synced_at = sent_at
        session.coros_sync_error = None
        saved = self.repository.save_session(self.athlete_profile_id, session)
        return self._answer(saved, result, sent_at)

    def _answer(self, saved: Any, result: dict[str, Any], sent_at: datetime) -> dict[str, Any]:
        other_workouts = list(dict.fromkeys([
            *(name for _, name in self.existing),
            *_extract_other_coros_workouts(
                result, created_id=saved.coros_workout_id, current_name=saved.title
            ),
        ]))
        action = "a été mise à jour" if self.is_update else "a été ajoutée"
        message = (
            f"« {saved.title} » {action} au calendrier COROS "
            f"du {saved.date.strftime('%d/%m/%Y')}. "
            "Synchronise ensuite ta montre avec l'application COROS."
        )
        remove_from_watch = None
        if self.relocate_from is not None:
            message += (
                " COROS ne permet pas de déplacer une séance : supprime l'ancienne "
                f"du {self.relocate_from.strftime('%d/%m/%Y')} dans l'application COROS."
            )
            remove_from_watch = {"date": self.relocate_from.isoformat(), "title": saved.title}
            _ask_to_remove_old_copy(
                self.db,
                self.athlete_profile_id,
                title=saved.title,
                old_day=self.relocate_from,
                new_day=saved.date,
            )
        if other_workouts:
            message += f" Autres séances déjà présentes ce jour : {', '.join(other_workouts)}."
        return {
            "status": "synced",
            "last_synced_at": (saved.coros_last_synced_at or sent_at).isoformat(),
            "message": message,
            "other_workouts": other_workouts,
            "remove_from_watch": remove_from_watch,
        }


def _first_key(properties: dict[str, Any], *names: str) -> str | None:
    return next((name for name in names if name in properties), None)


def _type_of(properties: dict[str, Any], key: str) -> Any:
    definition = properties.get(key)
    return definition.get("type") if isinstance(definition, dict) else None


def _readable(result: dict[str, Any]) -> str:
    """Réponse COROS pour le journal, coupée à 12 000 caractères."""
    return json.dumps(
        {
            "structuredContent": result.get("structuredContent"),
            "content": [
                item.get("text", "") if isinstance(item, dict) else item
                for item in result.get("content", [])
                if isinstance(item, (str, dict))
            ],
        },
        ensure_ascii=False,
        default=str,
    )[:12000]


def _scheduled_workout_found(client: CorosMcpClient, day, workout_id: str | None) -> bool:
    """Vrai si la séance COROS ``workout_id`` est planifiée le jour ``day``."""
    if not workout_id:
        return False
    try:
        result = client.call_tool(
            "queryScheduledWorkoutDetails",
            {"date": day.strftime("%Y%m%d"), "idInPlan": workout_id},
        )
    except CorosMcpAuthenticationError as exc:
        raise HTTPException(
            status_code=401,
            detail=EXPIRED,
        ) from exc
    except CorosMcpToolError:
        return False
    except CorosMcpError as exc:
        raise HTTPException(
            status_code=502,
            detail=(
                "Impossible de vérifier la séance déjà planifiée dans COROS. "
                "Aucune modification n'a été effectuée."
            ),
        ) from exc
    return _extract_coros_scheduled_details(result) is not None


_FRENCH_DAY = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_FRENCH_MONTH = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)


def _long_day(day) -> str:
    return f"{_FRENCH_DAY[day.weekday()]} {day.day} {_FRENCH_MONTH[day.month - 1]}"


def _ask_to_remove_old_copy(db: Session, athlete_profile_id: UUID, *, title: str, old_day, new_day) -> None:
    """Notification : l'ancienne copie COROS est à supprimer à la main."""
    try:
        from opencoach.database.models import AthleteProfile
        from opencoach.services import background

        user_id = db.execute(
            select(AthleteProfile.user_id).where(AthleteProfile.id == athlete_profile_id)
        ).scalar_one_or_none()
        if user_id is None:
            return
        background.notify_later(
            db,
            user_id=user_id,
            title="Supprime l'ancienne séance sur COROS",
            body=(
                f"« {title} » est maintenant {_long_day(new_day)} sur ta montre. "
                f"COROS ne sait pas la déplacer : supprime celle du {_long_day(old_day)} "
                "dans l'application COROS."
            ),
            url="/training",
            kind="sync_errors",
        )
    except Exception:  # noqa: BLE001 - le message de l'envoi le dit aussi
        logger.warning("Notification de suppression COROS non envoyée.")


def _push_is_stale(
    started_at: datetime | None,
    *,
    now: datetime | None = None,
) -> bool:
    """Autorise une réconciliation manuelle seulement après un délai de sécurité."""
    if started_at is None:
        return True
    current_time = now or datetime.now(timezone.utc)
    normalized_start = (
        started_at.replace(tzinfo=timezone.utc)
        if started_at.tzinfo is None
        else started_at
    )
    return current_time - normalized_start >= timedelta(minutes=5)
