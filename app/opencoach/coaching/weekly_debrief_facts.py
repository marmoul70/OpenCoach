"""Construction des faits du débrief hebdomadaire.

Ce module consolide les faits observables nécessaires au bilan
hebdomadaire.

Il reste volontairement indépendant de SQLAlchemy : les données
complémentaires issues du plan et des analyses d'exécution sont
résolues par la couche applicative puis injectées ici.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Mapping, Protocol
from uuid import UUID
from zoneinfo import ZoneInfo

from opencoach.coaching.weekly_debrief import (
    WeeklyDebriefFacts,
)
from opencoach.equipment.activity_classification import (
    ActivityEquipmentCategory,
    classify_sport_type,
)
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.training.extra_session import is_extra_session
from opencoach.training.load_estimation import estimate_load, estimate_prescribed_load

_LOCAL_ZONE = ZoneInfo("Europe/Paris")
_RUNNING = frozenset(
    {
        ActivityEquipmentCategory.ROAD_RUNNING,
        ActivityEquipmentCategory.TRAIL_RUNNING,
    }
)
_STRENGTH_SPORT_TYPES = frozenset(
    {
        "Renforcement musculaire",
        "Entraînement hybride",
        "WeightTraining",
        "Workout",
        "Crossfit",
    }
)
# Une sortie remplace une séance manquée si elle dure au moins 70 % de ce
# qui était prévu.
_COMPENSATION_SHARE = 0.70


class WeeklyTrainingSession(Protocol):
    """Vue minimale d'une séance utile au bilan."""

    id: UUID
    status: str
    duration_minutes: int
    activity_id: UUID | None


class WeeklyActivity(Protocol):
    """Vue minimale d'une activité utile au bilan."""

    id: UUID
    moving_time_seconds: int | None
    elapsed_time_seconds: int | None
    training_load: float | None


class WeeklyTrainingPlanSnapshot(Protocol):
    """Vue minimale du plan hebdomadaire persistant."""

    target_load: float | None


class WeeklyExecutionAnalysis(Protocol):
    """Vue minimale d'une analyse d'exécution persistée."""

    training_session_id: UUID
    overall_status: str
    technical_status: str | None


class WeeklyTrainingSessionReader(Protocol):
    """Source des séances d'une semaine."""

    def list_sessions_between(
        self,
        athlete_profile_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[WeeklyTrainingSession]:
        ...


class WeeklyActivityReader(Protocol):
    """Source des activités d'une semaine."""

    def list_activities_between(
        self,
        athlete_profile_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[WeeklyActivity]:
        ...


def activity_minutes(
    activity: WeeklyActivity,
) -> float:
    """Retourne la meilleure durée réelle disponible."""

    seconds = activity.moving_time_seconds

    if seconds is None:
        seconds = activity.elapsed_time_seconds

    if seconds is None:
        return 0.0

    return max(
        float(seconds) / 60.0,
        0.0,
    )


def _resolve_intensity_counts(
    analyses: tuple[WeeklyExecutionAnalysis, ...],
) -> tuple[int, int]:
    """Compte les analyses exploitables et pleinement conformes.

    ``compliant`` est une conformité pleine.

    ``partial`` et ``non_compliant`` sont analysés mais ne comptent
    pas comme pleinement conformes.

    ``not_applicable`` et ``insufficient_data`` restent neutres et
    ne pénalisent donc pas artificiellement l'athlète.
    """

    analyzed = 0
    compliant = 0

    for analysis in analyses:
        status = analysis.overall_status

        if status in {
            "not_applicable",
            "insufficient_data",
        }:
            continue

        if status not in {
            "compliant",
            "partial",
            "non_compliant",
        }:
            continue

        analyzed += 1

        if status == "compliant":
            compliant += 1

    return compliant, analyzed


def _activity_date(activity) -> date | None:
    """Jour local d'une activité, si l'horodatage est connu."""

    local = getattr(activity, "start_at_local", None)
    if isinstance(local, datetime):
        return local.date()
    return _local_date(getattr(activity, "start_at", None))


def _local_date(moment) -> date | None:
    """Jour à Paris d'un horodatage (UTC s'il est sans fuseau)."""

    if not isinstance(moment, datetime):
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(_LOCAL_ZONE).date()


def _activity_family(activity) -> str | None:
    sport_type = getattr(activity, "sport_type", None)
    if not sport_type:
        return None
    if sport_type in _STRENGTH_SPORT_TYPES:
        return "strength"
    if classify_sport_type(sport_type) in _RUNNING:
        return "running"
    return None


def _replaceable_family(session) -> str | None:
    """Famille d'une séance qu'une sortie libre peut remplacer.

    Une séance de qualité ne l'est jamais : la sortie libre ne dit rien de
    son contenu.
    """

    try:
        stimulus = TrainingStimulus(str(getattr(session, "type", "")))
    except ValueError:
        return None
    if str(stimulus).startswith("strength"):
        return "strength"
    if stimulus_load_category(stimulus) is StimulusLoadCategory.QUALITY:
        return None
    return "running"


def _compensated_session_ids(sessions, activities) -> frozenset[UUID]:
    """Séances manquées qu'une sortie hors programme a remplacées.

    L'athlète déplace souvent une séance sans le dire à l'application : le
    travail est fait, il doit compter.
    """

    missed = sorted(
        (session for session in sessions if session.status != "completed"),
        key=lambda session: session.duration_minutes,
        reverse=True,
    )
    available = list(activities)
    compensated = set()
    for session in missed:
        family = _replaceable_family(session)
        if family is None:
            continue
        candidates = [
            activity
            for activity in available
            if _activity_family(activity) == family
            and activity_minutes(activity)
            >= session.duration_minutes * _COMPENSATION_SHARE
        ]
        if not candidates:
            continue
        # La plus courte qui convient : une longue sortie reste disponible
        # pour une séance plus longue.
        best = min(candidates, key=activity_minutes)
        available = [item for item in available if item is not best]
        compensated.add(session.id)
    return frozenset(compensated)


@dataclass(frozen=True, slots=True)
class WeekWork:
    """Travail réel d'une semaine, rangé par rapport au programme."""

    # Séances du coach (ni repos ni séance ajoutée par l'athlète).
    prescribed: tuple
    # Faites sans sortie enregistrée : comptées à leur durée prévue.
    manual: tuple
    # Séances ajoutées à la main, sans sortie enregistrée.
    manual_extra: tuple
    # Sorties faites en plus du programme.
    extra_activities: tuple

    @property
    def extra_count(self) -> int:
        return len(self.extra_activities) + len(self.manual_extra)

    @property
    def extra_minutes(self) -> float:
        """Temps des séances en plus, à part de celui du programme."""

        return sum(activity_minutes(item) for item in self.extra_activities) + float(
            sum(max(int(item.duration_minutes or 0), 0) for item in self.manual_extra)
        )

    @property
    def manual_minutes(self) -> float:
        return float(sum(
            max(int(item.duration_minutes or 0), 0)
            for item in (*self.manual, *self.manual_extra)
        ))


def split_week_work(sessions, activities) -> WeekWork:
    """Sépare les séances du coach de ce qui a été fait en plus."""

    prescribed = tuple(
        session
        for session in sessions
        if getattr(session, "type", None) != "rest" and not is_extra_session(session)
    )
    linked = {
        session.activity_id
        for session in prescribed
        if session.activity_id is not None
    }
    unlinked = [item for item in activities if item.id not in linked]

    manual = []
    for session in prescribed:
        if session.status != "completed" or session.activity_id is not None:
            continue
        # « Marquée faite » et enregistrée par la montre sans être associée :
        # c'est le même travail, il ne compte qu'une fois.
        twin = next(
            (
                item
                for item in unlinked
                if _activity_date(item) is not None
                and _activity_date(item) == getattr(session, "date", None)
                and _activity_family(item) is not None
                and _activity_family(item) == _session_family(session)
            ),
            None,
        )
        if twin is None:
            manual.append(session)
        else:
            unlinked = [item for item in unlinked if item is not twin]

    return WeekWork(
        prescribed=prescribed,
        manual=tuple(manual),
        manual_extra=tuple(
            session
            for session in sessions
            if is_extra_session(session)
            and session.status == "completed"
            and session.activity_id is None
        ),
        extra_activities=tuple(unlinked),
    )


def _session_family(session) -> str | None:
    try:
        stimulus = TrainingStimulus(str(getattr(session, "type", "")))
    except ValueError:
        return None
    return "strength" if str(stimulus).startswith("strength") else "running"


def _manual_load(session, scale: float | None) -> float:
    """Charge estimée d'une séance faite sans sortie enregistrée."""

    minutes = max(int(session.duration_minutes or 0), 0)
    try:
        return estimate_load(
            duration_minutes=minutes,
            intensity=getattr(session, "intensity", None),
            scale=scale or 1.0,
        )
    except ValueError:
        return estimate_load(duration_minutes=minutes, intensity=None, scale=scale or 1.0)


def build_weekly_debrief_facts_from_history(
    *,
    athlete_profile_id: UUID,
    week_start: date,
    week_end: date,
    session_reader: WeeklyTrainingSessionReader,
    activity_reader: WeeklyActivityReader,
    weekly_plan: WeeklyTrainingPlanSnapshot | None = None,
    execution_analyses: (
        Mapping[UUID, WeeklyExecutionAnalysis] | None
    ) = None,
    key_session_ids: frozenset[UUID] = frozenset(),
    load_scale: float | None = None,
    usual_load: float | None = None,
    race_dates: frozenset[date] = frozenset(),
) -> WeeklyDebriefFacts:
    """Consolide les faits historiques d'une semaine.

    Les séances représentent le plan réellement persisté.
    Les activités représentent l'exécution réelle.

    ``weekly_plan`` apporte la charge cible persistée.

    ``execution_analyses`` contient les analyses d'exécution déjà
    résolues par la couche applicative.

    ``key_session_ids`` provient explicitement du snapshot de
    planning : aucune heuristique n'est appliquée à ``planning_key``
    ou au titre de la séance.

    ``load_scale`` ramène la charge prévue à l'échelle de la montre : elle
    est alors calculée sur les séances réellement programmées, et non sur
    la cible théorique de la trajectoire.

    ``race_dates`` : une course n'est pas une séance du programme, sa charge
    est écartée (la récupération d'après course a ses propres règles).
    """

    if week_end < week_start:
        raise ValueError(
            "week_end doit être postérieur ou égal à week_start."
        )

    sessions = list(
        session_reader.list_sessions_between(
            athlete_profile_id,
            week_start,
            week_end,
        )
    )

    activities = list(
        activity_reader.list_activities_between(
            athlete_profile_id,
            week_start,
            week_end,
        )
    )

    # Une activité hors programme peut être enregistrée comme séance
    # « supplémentaire » : elle n'a jamais été prescrite.
    all_sessions = sessions
    sessions = list(split_week_work(all_sessions, ()).prescribed)

    if race_dates:
        activities = [
            activity
            for activity in activities
            if _activity_date(activity) not in race_dates
        ]

    plan_date = _local_date(getattr(weekly_plan, "generated_at", None))
    if (
        plan_date is not None
        and plan_date > week_start
        and not any(
            getattr(session, "date", plan_date) < plan_date
            for session in sessions
        )
    ):
        # Programme créé en cours de semaine : ce qui a été couru avant ne
        # peut pas être comparé à ce qu'il prévoit.
        activities = [
            activity
            for activity in activities
            if (_activity_date(activity) or plan_date) >= plan_date
        ]

    planned_sessions = len(sessions)

    completed_sessions = sum(
        1
        for session in sessions
        if session.status == "completed"
    )

    skipped_sessions = sum(
        1
        for session in sessions
        if session.status == "skipped"
    )

    planned_duration_minutes = sum(
        max(
            int(session.duration_minutes),
            0,
        )
        for session in sessions
    )

    work = split_week_work(all_sessions, activities)
    compensated = _compensated_session_ids(sessions, work.extra_activities)

    supplementary_sessions = work.extra_count - len(compensated)

    actual_duration_minutes = sum(
        activity_minutes(activity)
        for activity in activities
    ) + work.manual_minutes

    actual_load = sum(
        max(
            float(activity.training_load),
            0.0,
        )
        for activity in activities
        if activity.training_load is not None
    ) + sum(
        _manual_load(session, load_scale)
        for session in (*work.manual, *work.manual_extra)
    )

    planned_load = 0.0

    if (
        weekly_plan is not None
        and weekly_plan.target_load is not None
    ):
        planned_load = max(
            float(weekly_plan.target_load),
            0.0,
        )

    if load_scale is not None:
        planned_load = sum(
            estimate_prescribed_load(session, load_scale)
            for session in sessions
        )

    sessions_by_id = {
        session.id: session
        for session in sessions
        if getattr(session, "id", None) is not None
    }

    key_sessions_planned = sum(
        1
        for session_id in key_session_ids
        if session_id in sessions_by_id
    )

    key_sessions_completed = sum(
        1
        for session_id in key_session_ids
        if (
            session_id in sessions_by_id
            and (
                sessions_by_id[session_id].status
                == "completed"
                or session_id in compensated
            )
        )
    )

    relevant_analyses = tuple(
        analysis
        for session_id, analysis in (
            execution_analyses or {}
        ).items()
        if (
            session_id in sessions_by_id
            and sessions_by_id[session_id].status
            == "completed"
        )
    )

    (
        compliant_intensity_sessions,
        analyzed_intensity_sessions,
    ) = _resolve_intensity_counts(
        relevant_analyses
    )

    # Sémantique T6.5.1 conservée :
    # la confiance décrit la présence d'un historique observable,
    # pas la disponibilité de chaque source d'enrichissement.
    history_confidence = (
        1.0
        if sessions or activities
        else 0.0
    )

    return WeeklyDebriefFacts(
        week_start=week_start,
        week_end=week_end,
        planned_sessions=planned_sessions,
        completed_sessions=completed_sessions,
        skipped_sessions=skipped_sessions,
        supplementary_sessions=supplementary_sessions,
        planned_duration_minutes=planned_duration_minutes,
        actual_duration_minutes=round(
            actual_duration_minutes,
            2,
        ),
        planned_load=round(
            planned_load,
            2,
        ),
        actual_load=round(
            actual_load,
            2,
        ),
        key_sessions_planned=key_sessions_planned,
        key_sessions_completed=key_sessions_completed,
        compliant_intensity_sessions=(
            compliant_intensity_sessions
        ),
        analyzed_intensity_sessions=(
            analyzed_intensity_sessions
        ),
        history_confidence=history_confidence,
        usual_load=(
            round(usual_load, 2) if usual_load else None
        ),
        compensated_sessions=len(compensated),
    )
