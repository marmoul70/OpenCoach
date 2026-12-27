"""Déplacer, inverser ou annuler une séance, puis mettre la montre à jour."""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.session_change import (
    HORIZON_DAYS,
    ChangeKind,
    ChangeOption,
    DayState,
    build_change_options,
    build_plan_options,
)
from opencoach.database.models import Race
from opencoach.database.repositories.sql_athlete_constraint import SqlAthleteConstraintRepository
from opencoach.database.repositories.sql_daily_adaptation import SqlDailyAdaptationRepository
from opencoach.database.repositories.sql_daily_checkin import SqlDailyCheckInRepository
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.models import AthleteProfile, TrainingSession
from opencoach.planning.athlete.weekly_availability import build_weekly_availability
from opencoach.planning.sessions.athlete_swap import mark_moved
from opencoach.planning.weekly.masters_spacing import age_on, is_masters

logger = logging.getLogger(__name__)

# « day » : ça ne va pas aujourd'hui. « plan » : l'athlète organise sa semaine.
ChangeMode = Literal["day", "plan"]

_ON_WATCH = {"synced", "unknown", "pending"}


class SessionChangeError(ValueError):
    """Changement impossible, avec un message pour l'athlète."""


@dataclass(frozen=True, slots=True)
class SessionChangeResult:
    session: TrainingSession
    other: TrainingSession | None
    # Titres des séances mises à jour, ou à vérifier à la main, dans COROS.
    watch_updated: tuple[str, ...]
    watch_manual: tuple[str, ...]
    # Anciennes copies à supprimer dans l'appli COROS : (titre, ancien jour ISO).
    watch_remove: tuple[tuple[str, str], ...] = ()


def is_on_watch(session: TrainingSession) -> bool:
    return session.coros_workout_id is not None or session.coros_sync_status in _ON_WATCH


class SessionChangeService:
    def __init__(
        self,
        *,
        db: Session,
        athlete_profile_id: UUID,
        athlete_provider: Callable[[], AthleteProfile],
        today: date,
        push_to_watch: Callable[[UUID], object],
        sync_intervals: Callable[[date, date], None],
    ) -> None:
        self.db = db
        self.athlete_profile_id = athlete_profile_id
        self.athlete_provider = athlete_provider
        self.today = today
        self.push_to_watch = push_to_watch
        self.sync_intervals = sync_intervals
        self.repository = SqlTrainingSessionRepository(db)

    def options(
        self, session_id: UUID, mode: ChangeMode = "day"
    ) -> tuple[TrainingSession, tuple[ChangeOption, ...]]:
        session = self._changeable(session_id, mode)
        # La veille du premier jour et le lendemain du dernier comptent aussi.
        first = self.today
        last = self.today + timedelta(days=HORIZON_DAYS + 1)
        if mode == "plan":
            start = max(self.today, session.date - timedelta(days=session.date.weekday()))
            first, last = start - timedelta(days=1), start + timedelta(days=HORIZON_DAYS + 1)
        reference = session.date if mode == "plan" else self.today
        week_start = reference - timedelta(days=reference.weekday())
        constraints = tuple(
            SqlAthleteConstraintRepository(self.db).list_overlapping(
                self.athlete_profile_id, week_start, week_start + timedelta(days=13)
            )
        )
        athlete = self.athlete_provider()
        days = tuple(
            day
            for start in (week_start, week_start + timedelta(days=7))
            for day in build_weekly_availability(
                athlete=athlete, week_start=start, constraints=constraints
            ).days
        )
        races = self.db.scalars(
            select(Race.date).where(
                Race.athlete_profile_id == self.athlete_profile_id,
                Race.date >= first,
                Race.date <= last + timedelta(days=1),
                Race.status != "cancelled",
            )
        ).all()
        arguments = dict(
            session=session,
            sessions=self.repository.list_sessions_between(self.athlete_profile_id, first, last),
            days=days,
            race_dates=frozenset(races),
            today=self.today,
            state=self.day_state(),
        )
        if mode != "plan":
            return session, build_change_options(**arguments)
        # 50 ans et plus : jour trop proche d'une autre séance dure signalé, jamais retiré.
        masters = is_masters(age_on(athlete.identity.birth_date, self.today))
        return session, build_plan_options(**arguments, masters=masters)

    def move(
        self,
        session_id: UUID,
        target: date,
        mode: ChangeMode = "day",
        kind: ChangeKind | None = None,
    ) -> SessionChangeResult:
        """Place la séance ce jour-là, ou l'inverse avec la séance prévue.

        ``kind`` départage les deux quand le même jour permet l'un et l'autre.
        """

        session, options = self.options(session_id, mode)
        option = next(
            (item for item in options if item.date == target and kind in (None, item.kind)), None
        )
        if option is None:
            raise SessionChangeError("Ce jour n'est plus possible : choisis-en un autre.")

        source_day = session.date
        other = option.other
        mark_moved(session)
        session.date = target
        session = self.repository.save_session(self.athlete_profile_id, session)
        if other is not None:
            mark_moved(other)
            other.date = source_day
            other = self.repository.save_session(self.athlete_profile_id, other)

        changed = [item for item in (session, other) if item is not None]
        self._after_change(changed, min(source_day, target), max(source_day, target))
        updated, manual, remove = self._update_watch(changed)
        return SessionChangeResult(session, other, updated, manual, remove)

    def cancel(self, session_id: UUID, mode: ChangeMode = "day") -> SessionChangeResult:
        session = self._changeable(session_id, mode)
        on_watch = is_on_watch(session)
        session = self.repository.update_status(self.athlete_profile_id, session_id, "skipped")
        self._after_change([session], session.date, session.date)
        # COROS ne permet pas de retirer une séance à distance.
        return SessionChangeResult(session, None, (), (session.title,) if on_watch else ())

    def _changeable(self, session_id: UUID, mode: ChangeMode) -> TrainingSession:
        session = self.repository.get_session(self.athlete_profile_id, session_id)
        if session is None:
            raise LookupError("Séance introuvable.")
        if session.status != "planned" or session.activity_id is not None or session.type == "rest":
            raise SessionChangeError("Seule une séance prévue peut être changée.")
        # Une séance manquée plus tôt dans la semaine peut encore être replacée.
        monday = self.today - timedelta(days=self.today.weekday())
        if session.date < (monday if mode == "plan" else self.today):
            raise SessionChangeError("Cette séance est passée.")
        return session

    def day_state(self) -> DayState:
        checkin = SqlDailyCheckInRepository(self.db).get_for_date(self.athlete_profile_id, self.today)
        if checkin is None:
            return DayState()
        return DayState(
            unwell=checkin.illness or checkin.pain_wellness_rating <= 2,
            unavailable=checkin.unavailable,
        )

    def _after_change(self, sessions: list[TrainingSession], start: date, end: date) -> None:
        self._close_today_decision()
        if any(session.intervals_external_id for session in sessions):
            try:
                self.sync_intervals(start, end)
            except Exception:  # noqa: BLE001 - le plan OpenCoach est déjà à jour
                logger.warning("Intervals non mis à jour après un changement de séance.")

    def _close_today_decision(self) -> None:
        checkin = SqlDailyCheckInRepository(self.db).get_for_date(self.athlete_profile_id, self.today)
        if checkin is None or checkin.id is None:
            return
        decisions = SqlDailyAdaptationRepository(self.db)
        proposal = decisions.get_for_checkin(self.athlete_profile_id, checkin.id)
        if proposal is not None:
            decisions.save(self.athlete_profile_id, proposal.accept())

    def _update_watch(
        self, sessions: list[TrainingSession]
    ) -> tuple[tuple[str, ...], tuple[str, ...], tuple[tuple[str, str], ...]]:
        updated: list[str] = []
        manual: list[str] = []
        remove: list[tuple[str, str]] = []
        for session in sessions:
            if session.id is None or not is_on_watch(session):
                continue
            title = session.title
            try:
                result = self.push_to_watch(session.id)
                updated.append(title)
                old_copy = result.get("remove_from_watch") if isinstance(result, dict) else None
                if isinstance(old_copy, dict) and old_copy.get("date"):
                    remove.append((title, str(old_copy["date"])))
            except Exception:  # noqa: BLE001 - à refaire depuis la page de la séance
                logger.warning("Séance déplacée, calendrier COROS non mis à jour.")
                manual.append(title)
        return tuple(updated), tuple(manual), tuple(remove)
