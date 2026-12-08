"""Reprise progressive après une blessure ou une maladie.

La reprise est découpée en paliers d'environ une semaine. L'athlète
valide chaque palier (« passé sans douleur ni rechute ») ; une rechute
le fait redescendre d'un palier. Le dernier écran demande un feu vert
déclaratif : plus de symptômes, envie de reprendre, et, après une
blessure longue, l'accord d'un soignant.

Aucun diagnostic médical : le coach applique des garde-fous simples et
renvoie vers un professionnel de santé au moindre doute.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.return_to_training.policy import (
    build_return_to_training_policy,
)
from opencoach.planning.trajectory.event import (
    EventImpact,
    TrajectoryEvent,
    TrajectoryEventType,
)


# Part du volume habituel visée à chaque palier, selon leur nombre.
STEP_SHARES: dict[int, tuple[float, ...]] = {
    1: (0.6,),
    2: (0.5, 0.75),
    3: (0.4, 0.6, 0.8),
    4: (0.4, 0.55, 0.7, 0.85),
}

# Un palier se valide au plus tôt après ce nombre de jours.
MIN_STEP_DAYS = 5

# Un arrêt terminé depuis plus longtemps sans suivi n'est plus proposé.
RETURN_WINDOW_DAYS = 56

# Une reprise terminée reste affichée quelques jours.
COMPLETED_VISIBLE_DAYS = 7

# Seuil au-delà duquel une blessure demande l'accord d'un soignant.
CLEARANCE_DAYS = 7


@dataclass(frozen=True, slots=True)
class ReturnEpisode:
    """Arrêt déclaré (contrainte blessure ou maladie)."""

    constraint_id: object
    kind: str  # "injury" | "illness"
    start_date: date
    end_date: date
    notes: str | None = None


@dataclass(frozen=True, slots=True)
class ReturnProgressState:
    """Avancement enregistré de la reprise."""

    validated_steps: int
    step_started_on: date
    setbacks: int = 0
    symptoms_free: bool | None = None
    feels_ready: bool | None = None
    clearance_confirmed: bool | None = None
    completed_on: date | None = None


@dataclass(frozen=True, slots=True)
class ReturnStep:
    index: int
    title: str
    volume_share: float
    weekly_minutes: int | None
    longest_run_minutes: int | None
    sessions: str
    guidance: tuple[str, ...]
    state: str  # "done" | "current" | "locked"


@dataclass(frozen=True, slots=True)
class ReturnPlan:
    constraint_id: object
    kind: str
    status: str  # "stopped" | "returning" | "final_check" | "completed"
    start_date: date
    end_date: date
    disruption_days: int
    usual_weekly_minutes: int | None
    steps: tuple[ReturnStep, ...]
    current_step: int | None
    can_validate: bool
    validate_from: date | None
    setbacks: int
    requires_clearance: bool
    symptoms_free: bool | None
    feels_ready: bool | None
    clearance_confirmed: bool | None
    completed_on: date | None
    headline: str
    advice: tuple[str, ...]


def disruption_days(episode: ReturnEpisode) -> int:
    return (episode.end_date - episode.start_date).days + 1


def step_count(episode: ReturnEpisode) -> int:
    """Nombre de paliers, d'après la politique du moteur de plan."""

    days = disruption_days(episode)
    event = TrajectoryEvent(
        event_id=f"constraint:{episode.constraint_id}",
        event_type=(
            TrajectoryEventType.INJURY
            if episode.kind == "injury"
            else TrajectoryEventType.ILLNESS
        ),
        start_date=episode.start_date,
        end_date=episode.end_date,
        # Même règle que le contexte de planification.
        impact=EventImpact.HIGH if days >= 7 else EventImpact.MODERATE,
    )
    policy = build_return_to_training_policy(event)
    weeks = policy.minimum_weeks if policy else 1
    return max(1, min(4, weeks))


def requires_clearance(episode: ReturnEpisode) -> bool:
    return episode.kind == "injury" and disruption_days(episode) >= CLEARANCE_DAYS


def start_progress(episode: ReturnEpisode) -> ReturnProgressState:
    """Avancement initial : premier palier dès le lendemain de l'arrêt."""

    return ReturnProgressState(
        validated_steps=0,
        step_started_on=episode.end_date + timedelta(days=1),
    )


def validate_step(
    progress: ReturnProgressState,
    *,
    episode: ReturnEpisode,
    today: date,
    ok: bool,
) -> ReturnProgressState:
    """Palier franchi (ok) ou rechute (redescend d'un palier)."""

    if progress.completed_on is not None:
        raise ValueError("La reprise est déjà terminée.")
    if today <= episode.end_date and ok:
        raise ValueError("L'arrêt est encore en cours.")
    if ok:
        if progress.validated_steps >= step_count(episode):
            raise ValueError("Tous les paliers sont déjà validés.")
        if today < progress.step_started_on + timedelta(days=MIN_STEP_DAYS):
            raise ValueError("Ce palier se valide après quelques jours de pratique.")
        return ReturnProgressState(
            validated_steps=progress.validated_steps + 1,
            step_started_on=today,
            setbacks=progress.setbacks,
        )
    return ReturnProgressState(
        validated_steps=max(0, progress.validated_steps - 1),
        step_started_on=today,
        setbacks=progress.setbacks + 1,
    )


def answer_final_check(
    progress: ReturnProgressState,
    *,
    episode: ReturnEpisode,
    today: date,
    symptoms_free: bool,
    feels_ready: bool,
    clearance_confirmed: bool | None,
) -> ReturnProgressState:
    """Feu vert final : la reprise se termine si tout est confirmé."""

    if progress.validated_steps < step_count(episode):
        raise ValueError("Valide d'abord tous les paliers.")
    if progress.completed_on is not None:
        raise ValueError("La reprise est déjà terminée.")
    needs_clearance = requires_clearance(episode)
    done = (
        symptoms_free
        and feels_ready
        and (clearance_confirmed is True or not needs_clearance)
    )
    return ReturnProgressState(
        validated_steps=progress.validated_steps,
        step_started_on=progress.step_started_on,
        setbacks=progress.setbacks,
        symptoms_free=symptoms_free,
        feels_ready=feels_ready,
        clearance_confirmed=clearance_confirmed if needs_clearance else None,
        completed_on=today if done else None,
    )


def episode_is_relevant(
    episode: ReturnEpisode,
    progress: ReturnProgressState | None,
    today: date,
) -> bool:
    """Arrêt à afficher : en cours, en reprise, ou reprise juste finie."""

    if episode.start_date > today:
        return False
    if today <= episode.end_date:
        return True
    if progress is None:
        return (today - episode.end_date).days <= RETURN_WINDOW_DAYS
    if progress.completed_on is not None:
        return (today - progress.completed_on).days <= COMPLETED_VISIBLE_DAYS
    return True


def build_return_plan(
    episode: ReturnEpisode,
    progress: ReturnProgressState | None,
    *,
    today: date,
    usual_weekly_minutes: float | None,
) -> ReturnPlan:
    count = step_count(episode)
    shares = STEP_SHARES[count]
    current = progress or start_progress(episode)
    injury = episode.kind == "injury"
    needs_clearance = requires_clearance(episode)

    # Arrêt levé le jour même : la reprise commence le lendemain.
    if today <= episode.end_date and progress is None:
        status = "stopped"
    elif current.completed_on is not None:
        status = "completed"
    elif current.validated_steps >= count:
        status = "final_check"
    else:
        status = "returning"

    current_step = current.validated_steps if status == "returning" else None
    validate_from = (
        current.step_started_on + timedelta(days=MIN_STEP_DAYS)
        if status == "returning"
        else None
    )

    steps = tuple(
        _step(
            index=index,
            count=count,
            share=share,
            injury=injury,
            usual_weekly_minutes=usual_weekly_minutes,
            state=(
                "done"
                if index < current.validated_steps or status == "completed"
                else "current"
                if index == current_step
                else "locked"
            ),
        )
        for index, share in enumerate(shares)
    )

    return ReturnPlan(
        constraint_id=episode.constraint_id,
        kind=episode.kind,
        status=status,
        start_date=episode.start_date,
        end_date=episode.end_date,
        disruption_days=disruption_days(episode),
        usual_weekly_minutes=(
            round(usual_weekly_minutes) if usual_weekly_minutes else None
        ),
        steps=steps,
        current_step=current_step,
        can_validate=validate_from is not None and today >= validate_from,
        validate_from=validate_from,
        setbacks=current.setbacks,
        requires_clearance=needs_clearance,
        symptoms_free=current.symptoms_free,
        feels_ready=current.feels_ready,
        clearance_confirmed=current.clearance_confirmed,
        completed_on=current.completed_on,
        headline=_headline(status, episode, count, current_step, today),
        advice=_advice(status, injury, needs_clearance),
    )


def _round5(minutes: float) -> int:
    return max(5, int(round(minutes / 5)) * 5)


def _step(
    *,
    index: int,
    count: int,
    share: float,
    injury: bool,
    usual_weekly_minutes: float | None,
    state: str,
) -> ReturnStep:
    last = index == count - 1
    first = index == 0
    weekly = (
        _round5(usual_weekly_minutes * share) if usual_weekly_minutes else None
    )
    longest = _round5(weekly * 0.35) if weekly else None

    guidance: list[str] = []
    if first:
        guidance.append("Footings faciles uniquement, en aisance respiratoire (Z1–Z2).")
        guidance.append(
            "Alterne course et marche si besoin, un jour de repos entre deux sorties."
        )
        if injury:
            guidance.append("Terrain plat et souple, pas de descente ni de fractionné.")
        else:
            guidance.append("Arrête la sortie si la fatigue ou la toux reviennent.")
    elif not last:
        guidance.append("Allonge un peu les sorties, toujours en endurance facile.")
        if injury:
            guidance.append("Un peu de dénivelé possible si la zone reste silencieuse.")
    else:
        guidance.append("Volume presque habituel, la plupart des sorties en endurance.")
        guidance.append(
            "Quelques accélérations courtes en fin de footing si tout va bien."
        )
        if injury:
            guidance.append("Réintroduis les descentes et le terrain technique peu à peu.")

    return ReturnStep(
        index=index,
        title=f"Palier {index + 1}",
        volume_share=share,
        weekly_minutes=weekly,
        longest_run_minutes=longest,
        sessions="3 sorties maximum" if first else "3 à 4 sorties",
        guidance=tuple(guidance),
        state=state,
    )


def _headline(
    status: str,
    episode: ReturnEpisode,
    count: int,
    current_step: int | None,
    today: date,
) -> str:
    what = "blessure" if episode.kind == "injury" else "maladie"
    if status == "stopped":
        days = (today - episode.start_date).days + 1
        return (
            f"Arrêt pour {what} depuis {days} jour{'s' if days > 1 else ''} : "
            "le plan est en pause. Dis-moi quand tu te sens rétabli."
        )
    if status == "returning":
        return (
            f"Reprise après {what} : palier {current_step + 1} sur {count}."
        )
    if status == "final_check":
        return "Tous les paliers sont franchis. Dernière vérification avant le retour au plan."
    return "Reprise terminée : le plan habituel reprend."


def _advice(status: str, injury: bool, needs_clearance: bool) -> tuple[str, ...]:
    if status == "completed":
        return ("Garde une oreille attentive à la zone touchée les premières semaines.",)
    items: list[str] = []
    if injury:
        items.append(
            "Douleur acceptable : 2 sur 10 au plus pendant la sortie, "
            "et rien de plus le lendemain matin."
        )
        items.append(
            "Douleur qui augmente, boiterie ou gonflement : arrête et déclare une rechute."
        )
        if needs_clearance:
            items.append(
                "Après une blessure longue, demande l'avis de ton médecin "
                "ou de ton kiné avant le retour au plan complet."
            )
    else:
        items.append(
            "Après une fièvre, attends au moins 24 h sans fièvre avant de courir."
        )
        items.append(
            "FC plus haute que d'habitude à allure facile : ralentis, "
            "c'est normal quelques jours."
        )
        items.append(
            "Douleur thoracique, essoufflement inhabituel ou palpitations : "
            "arrête et consulte."
        )
    return tuple(items)


# --- Lien avec le moteur de plan -------------------------------------------


@dataclass(frozen=True, slots=True)
class ReturnEngineSnapshot:
    """Reprise suivie, transmise au moteur hebdomadaire."""

    episode: ReturnEpisode
    progress: ReturnProgressState | None


def merge_return_events(
    events: tuple[TrajectoryEvent, ...],
    snapshot: ReturnEngineSnapshot | None,
    planning_date: date,
) -> tuple[TrajectoryEvent, ...]:
    """Garde la phase de reprise tant que l'athlète ne l'a pas terminée.

    Sans suivi, le moteur ne voit l'arrêt que 7 jours après sa fin. Une
    reprise en cours reste donc transmise au-delà ; une reprise terminée
    par l'athlète n'impose plus rien.
    """

    # Sans suivi commencé par l'athlète, la règle des 7 jours s'applique.
    if (
        snapshot is None
        or snapshot.progress is None
        or snapshot.episode.end_date >= planning_date
    ):
        return events
    event_id = f"constraint:{snapshot.episode.constraint_id}"
    others = tuple(event for event in events if event.event_id != event_id)
    if snapshot.progress.completed_on is not None:
        return others
    episode = snapshot.episode
    return others + (
        TrajectoryEvent(
            event_id=event_id,
            event_type=(
                TrajectoryEventType.INJURY
                if episode.kind == "injury"
                else TrajectoryEventType.ILLNESS
            ),
            start_date=episode.start_date,
            end_date=episode.end_date,
            impact=(
                EventImpact.HIGH
                if disruption_days(episode) >= 7
                else EventImpact.MODERATE
            ),
        ),
    )


def apply_athlete_answers(readiness, snapshot: ReturnEngineSnapshot | None):
    """Complète l'état de reprise avec les réponses de l'athlète.

    Les données physiologiques peuvent toujours bloquer (« récupération
    insuffisante ») ; seules les réponses de l'athlète confirment.
    """

    from opencoach.planning.return_to_training.clearance import (
        ReadinessAnswer,
        ReturnToTrainingReadiness,
    )

    if snapshot is None or snapshot.progress is None:
        return readiness

    def answer(value: bool | None) -> ReadinessAnswer:
        if value is None:
            return ReadinessAnswer.UNKNOWN
        return ReadinessAnswer.YES if value else ReadinessAnswer.NO

    progress = snapshot.progress
    symptoms = (
        ReadinessAnswer.UNKNOWN
        if progress.symptoms_free is None
        else ReadinessAnswer.NO if progress.symptoms_free else ReadinessAnswer.YES
    )
    recovery = (
        readiness.recovery_sufficient
        if readiness.recovery_sufficient is ReadinessAnswer.NO
        else answer(progress.feels_ready)
    )
    return ReturnToTrainingReadiness(
        blocking_symptoms=symptoms,
        recovery_sufficient=recovery,
        clearance_confirmed=answer(progress.clearance_confirmed),
    )
