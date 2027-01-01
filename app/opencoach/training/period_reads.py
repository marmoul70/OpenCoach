"""Une seule lecture en base pour un calcul répété jour par jour.

Un bilan de sept jours ou de six semaines refait le même calcul pour chaque
jour : sans précaution, chacun relit les mêmes sorties et les mêmes séances.
Les services concernés exposent ``over_period`` : le même service, branché sur
une lecture unique de la période gardée en mémoire le temps du calcul.
"""

from __future__ import annotations

from datetime import date
from uuid import UUID

from opencoach.models import Activity, TrainingSession


class PeriodActivities:
    """Sorties d'une période, lues une fois puis filtrées en mémoire."""

    def __init__(self, repository, athlete_profile_id: UUID, start: date, end: date) -> None:
        self._repository = repository
        self._key = (athlete_profile_id, start, end)
        self._items: list[tuple[date, Activity]] | None = None

    def list_activities_between(self, athlete_profile_id: UUID, start_date: date, end_date: date) -> list[Activity]:
        owner, start, end = self._key
        if athlete_profile_id != owner or start_date < start or end_date > end:
            return self._repository.list_activities_between(athlete_profile_id, start_date, end_date)
        if self._items is None:
            self._items = [
                ((activity.start_at_local or activity.start_at).date(), activity)
                for activity in self._repository.list_activities_between(owner, start, end)
            ]
        return [activity for day, activity in self._items if start_date <= day <= end_date]


class PeriodSessions:
    """Séances d'une période, lues une fois puis filtrées en mémoire."""

    def __init__(self, repository, athlete_profile_id: UUID, start: date, end: date) -> None:
        self._repository = repository
        self._key = (athlete_profile_id, start, end)
        self._items: list[TrainingSession] | None = None

    def list_sessions_between(self, athlete_profile_id: UUID, start_date: date, end_date: date) -> list[TrainingSession]:
        owner, start, end = self._key
        if athlete_profile_id != owner or start_date < start or end_date > end:
            return self._repository.list_sessions_between(athlete_profile_id, start_date, end_date)
        if self._items is None:
            self._items = self._repository.list_sessions_between(owner, start, end)
        return [session for session in self._items if start_date <= session.date <= end_date]


def over_period(service, athlete_profile_id: UUID, start: date, end: date):
    """Le service branché sur une lecture unique, ou lui-même s'il ne sait pas le faire."""

    provider = getattr(service, "over_period", None)
    return service if provider is None else provider(athlete_profile_id, start, end)
