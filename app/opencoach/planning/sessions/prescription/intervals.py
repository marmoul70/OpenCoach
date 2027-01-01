"""Prescription déterministe des structures de travail OpenCoach.

Ce module transforme une durée utile et un stimulus en structure
d'entraînement concrète.

Les durées de répétition peuvent être exprimées en secondes afin de
représenter correctement les fractions courtes, notamment pour :

- VO2max ;
- force en côte ;
- travail technique court.

Les calculs internes utilisent les secondes afin d'éviter toute
approximation.
"""

from __future__ import annotations

from opencoach.planning.sessions.variant_preferences import (
    format_already_planned,
    recent_session_count,
    starting_session_count,
    rotation,
)

from dataclasses import dataclass, replace
from enum import StrEnum

from opencoach.planning.sessions.prescription.strength import (
    build_strength_exercises,
    describe_strength_exercises,
)
from opencoach.planning.sessions.prescription.distance_target import (
    DistanceRepetitionTarget,
)

from opencoach.planning.stimulus.training import (
    TrainingStimulus,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)


class WorkStructureType(StrEnum):
    """Famille de structure utilisée pour un bloc principal."""

    CONTINUOUS = "continuous"
    INTERVALS = "intervals"
    REPEATS = "repeats"
    TECHNICAL = "technical"
    STRENGTH = "strength"
    CIRCUIT = "circuit"


class CircuitStepType(StrEnum):
    """Nature d'une étape dans un circuit composite."""

    STRENGTH = "strength"
    WORK = "work"
    RECOVERY = "recovery"


@dataclass(frozen=True, slots=True)
class CircuitStep:
    """Étape élémentaire d'un circuit composite."""

    step_type: CircuitStepType
    duration_seconds: int
    description: str

    def __post_init__(self) -> None:
        if (
            isinstance(self.duration_seconds, bool)
            or not isinstance(self.duration_seconds, int)
            or self.duration_seconds <= 0
        ):
            raise ValueError(
                "La durée d'une étape de circuit doit être un entier strictement positif."
            )

        if not self.description.strip():
            raise ValueError(
                "La description d'une étape de circuit ne peut pas être vide."
            )


@dataclass(frozen=True, slots=True)
class WorkCircuit:
    """Circuit composite répété plusieurs fois."""

    repetitions: int
    steps: tuple[
        CircuitStep,
        ...
    ]

    def __post_init__(self) -> None:
        if (
            isinstance(self.repetitions, bool)
            or not isinstance(self.repetitions, int)
            or self.repetitions <= 0
        ):
            raise ValueError(
                "Le nombre de répétitions d'un circuit doit être un entier strictement positif."
            )

        if not self.steps:
            raise ValueError(
                "Un circuit doit contenir au moins une étape."
            )

    @property
    def cycle_duration_seconds(self) -> int:
        return sum(
            step.duration_seconds
            for step in self.steps
        )

    @property
    def total_duration_seconds(self) -> int:
        return (
            self.repetitions
            * self.cycle_duration_seconds
        )

    @property
    def total_duration_minutes(self) -> float:
        return (
            self.total_duration_seconds
            / 60
        )


class WorkDurationUnit(StrEnum):
    """Unité d'une durée de répétition."""

    SECONDS = "seconds"
    MINUTES = "minutes"


@dataclass(frozen=True, slots=True)
class WorkInterval:
    """Description d'une série de répétitions.

    Le travail peut être défini soit par une durée, soit par une
    distance. Ces deux représentations sont mutuellement exclusives.

    La récupération reste pour l'instant exprimée en durée.
    """

    repetitions: int

    work_duration: int | None = None
    work_unit: WorkDurationUnit | None = None

    work_distance_meters: int | None = None

    # Cibles secondaires de relief : elles coexistent avec la durée
    # nécessaire au calcul de charge et au budget temporel.
    work_elevation_gain_meters: int | None = None

    repetition_target: (
        DistanceRepetitionTarget
        | None
    ) = None

    recovery_duration: int | None = None
    recovery_unit: WorkDurationUnit | None = None
    recovery_distance_meters: int | None = None
    recovery_elevation_gain_meters: int | None = None

    def __post_init__(
        self,
    ) -> None:
        if (
            isinstance(self.repetitions, bool)
            or not isinstance(self.repetitions, int)
            or self.repetitions <= 0
        ):
            raise ValueError(
                "Le nombre de répétitions doit être un entier strictement positif."
            )

        has_duration = (
            self.work_duration is not None
            or self.work_unit is not None
        )

        has_distance = (
            self.work_distance_meters is not None
        )

        if has_duration and has_distance:
            raise ValueError(
                "Une répétition doit définir une durée ou une distance, "
                "mais pas les deux."
            )

        if not has_duration and not has_distance:
            raise ValueError(
                "Une répétition doit définir une durée ou une distance."
            )

        if (
            self.work_duration is None
            and self.work_unit is not None
        ):
            raise ValueError(
                "Une unité de travail ne peut pas être définie "
                "sans durée de travail."
            )

        if (
            self.work_duration is not None
            and self.work_unit is None
        ):
            raise ValueError(
                "Une unité de travail est obligatoire "
                "lorsqu'une durée de travail est définie."
            )

        if (
            self.work_duration is not None
            and (
                isinstance(self.work_duration, bool)
                or not isinstance(self.work_duration, int)
                or self.work_duration <= 0
            )
        ):
            raise ValueError(
                "La durée de travail doit être un entier strictement positif."
            )

        if (
            self.repetition_target is not None
            and self.work_distance_meters is None
        ):
            raise ValueError(
                "Une cible de répétition nécessite "
                "une distance de travail."
            )

        if (
            self.repetition_target is not None
            and (
                self.repetition_target.distance_meters
                != self.work_distance_meters
            )
        ):
            raise ValueError(
                "La cible de répétition doit correspondre "
                "à la distance de travail."
            )

        for label, value in (
            ("distance de travail", self.work_distance_meters),
            ("dénivelé de travail", self.work_elevation_gain_meters),
            ("distance de récupération", self.recovery_distance_meters),
            ("dénivelé de récupération", self.recovery_elevation_gain_meters),
        ):
            if value is not None and (
                isinstance(value, bool)
                or not isinstance(value, int)
                or value <= 0
            ):
                raise ValueError(
                    f"Le {label} doit être un entier strictement positif."
                )

        if (
            self.recovery_distance_meters is not None
            and self.recovery_elevation_gain_meters is not None
        ):
            raise ValueError(
                "Une récupération ne peut pas cibler simultanément une distance et un dénivelé."
            )

        if (
            (self.recovery_distance_meters is not None
             or self.recovery_elevation_gain_meters is not None)
            and self.recovery_duration is None
        ):
            raise ValueError(
                "Une cible de récupération distance/D+ doit conserver une durée pour le calcul du planning."
            )

        if (
            self.recovery_duration is None
            and self.recovery_unit is not None
        ):
            raise ValueError(
                "Une unité de récupération ne peut pas être définie "
                "sans durée de récupération."
            )

        if (
            self.recovery_duration is not None
            and (
                isinstance(self.recovery_duration, bool)
                or not isinstance(self.recovery_duration, int)
                or self.recovery_duration <= 0
            )
        ):
            raise ValueError(
                "La durée de récupération doit être un entier strictement positif."
            )

        if (
            self.recovery_duration is not None
            and self.recovery_unit is None
        ):
            raise ValueError(
                "Une unité de récupération est obligatoire "
                "lorsqu'une durée de récupération est définie."
            )

    @property
    def work_seconds(
        self,
    ) -> int:
        """Durée d'une répétition de travail en secondes.

        Une répétition définie par distance ne possède pas encore
        de durée déterminée tant qu'aucune vitesse cible n'est connue.
        """

        if (
            self.work_duration is None
            or self.work_unit is None
        ):
            raise ValueError(
                "La durée de travail n'est pas disponible "
                "pour un intervalle défini par distance."
            )

        return _duration_to_seconds(
            value=self.work_duration,
            unit=self.work_unit,
        )

    @property
    def total_work_distance_meters(
        self,
    ) -> int:
        """Distance totale de travail lorsque la série est métrique."""

        if self.work_distance_meters is None:
            return 0

        return (
            self.repetitions
            * self.work_distance_meters
        )

    @property
    def recovery_seconds(
        self,
    ) -> int:
        """Durée d'une récupération en secondes."""

        if self.recovery_duration is None:
            return 0

        assert self.recovery_unit is not None

        return _duration_to_seconds(
            value=self.recovery_duration,
            unit=self.recovery_unit,
        )

    @property
    def total_work_seconds(
        self,
    ) -> int:
        """Temps cumulé de travail."""

        return (
            self.repetitions
            * self.work_seconds
        )

    @property
    def total_recovery_seconds(
        self,
    ) -> int:
        """Temps cumulé de récupération entre les répétitions."""

        if self.repetitions <= 1:
            return 0

        return (
            (self.repetitions - 1)
            * self.recovery_seconds
        )

    @property
    def total_duration_seconds(
        self,
    ) -> int:
        """Durée totale de la série."""

        return (
            self.total_work_seconds
            + self.total_recovery_seconds
        )

    @property
    def total_work_minutes(
        self,
    ) -> float:
        """Temps cumulé de travail en minutes."""

        return (
            self.total_work_seconds
            / 60
        )

    @property
    def total_duration_minutes(
        self,
    ) -> float:
        """Durée totale en minutes."""

        return (
            self.total_duration_seconds
            / 60
        )


@dataclass(frozen=True, slots=True)
class WorkStructure:
    """Structure concrète proposée pour le bloc principal."""

    structure_type: WorkStructureType

    stimulus: TrainingStimulus

    available_minutes: int

    intervals: tuple[
        WorkInterval,
        ...,
    ] = ()

    continuous_minutes: int | None = None

    circuit: WorkCircuit | None = None

    description: str = ""

    def __post_init__(
        self,
    ) -> None:
        if self.available_minutes <= 0:
            raise ValueError(
                "La durée disponible doit être positive."
            )

        if (
            self.continuous_minutes is not None
            and self.continuous_minutes <= 0
        ):
            raise ValueError(
                "La durée continue doit être positive."
            )

        if (
            self.continuous_minutes is not None
            and self.intervals
        ):
            raise ValueError(
                "Une structure ne peut pas être simultanément "
                "continue et fractionnée."
            )

        if (
            self.circuit is not None
            and self.intervals
        ):
            raise ValueError(
                "Une structure de circuit ne peut pas contenir "
                "des intervalles classiques."
            )

        if (
            self.circuit is not None
            and self.continuous_minutes is not None
        ):
            raise ValueError(
                "Une structure de circuit ne peut pas être "
                "simultanément continue."
            )


        if not self.description.strip():
            raise ValueError(
                "La description de la structure ne peut pas être vide."
            )

        if (
            self.planned_seconds
            > self.available_minutes * 60
        ):
            raise ValueError(
                "La structure de travail dépasse le temps disponible."
            )

    @property
    def planned_seconds(
        self,
    ) -> int:
        """Temps occupé par la structure en secondes."""

        if self.continuous_minutes is not None:
            return (
                self.continuous_minutes
                * 60
            )

        if self.circuit is not None:
            return (
                self.circuit.total_duration_seconds
            )

        total = 0

        for interval in self.intervals:
            if interval.work_distance_meters is not None:
                total += (
                    interval.repetitions
                    * _estimate_speed_repetition_seconds(
                        interval.work_distance_meters
                    )
                )

                total += (
                    max(
                        interval.repetitions - 1,
                        0,
                    )
                    * interval.recovery_seconds
                )

                continue

            total += interval.total_duration_seconds

        # Repos entre deux séries (pyramide, fartlek), sauf après la dernière.
        total += sum(
            interval.recovery_seconds
            for interval in self.intervals[:-1]
        )

        return total

    @property
    def planned_minutes(
        self,
    ) -> float:
        """Temps occupé par la structure en minutes."""

        return (
            self.planned_seconds
            / 60
        )


# Phases où les séances de relief suivent le parcours de la course.
_COURSE_SPECIFIC_PHASES = frozenset({
    TrainingPhase.BUILD,
    TrainingPhase.SPECIFIC,
})


def build_work_structure(
    *,
    stimulus: TrainingStimulus,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int = 1,
    long_climbs: bool = False,
    long_descents: bool = False,
) -> WorkStructure:
    """Construit une structure compatible avec le stimulus.

    ``long_climbs`` / ``long_descents`` : la course visée a de longues
    montées ou descentes ; les répétitions s'allongent en conséquence.
    """

    if available_minutes <= 0:
        raise ValueError(
            "La durée disponible doit être positive."
        )

    if phase_week_index < 1:
        raise ValueError(
            "L'indice de semaine dans la phase "
            "doit être supérieur ou égal à 1."
        )

    if stimulus is TrainingStimulus.THRESHOLD:
        return _build_threshold(
            phase=phase,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.VO2MAX:
        return _build_vo2max(
            phase=phase,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.SPEED_DEVELOPMENT:
        return _build_speed_development(
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.PRE_RACE_ACTIVATION:
        return _build_pre_race_activation(
            available_minutes=available_minutes,
        )

    if stimulus is TrainingStimulus.UPHILL_THRESHOLD:
        return _build_uphill_threshold(
            phase=phase,
            available_minutes=available_minutes,
            long_climbs=long_climbs,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.UPHILL_STRENGTH:
        return _build_uphill_strength(
            phase=phase,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.UPHILL_STRENGTH_ENDURANCE:
        return _build_uphill_strength_endurance(
            phase=phase,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.DOWNHILL_SPECIFICITY:
        return _build_downhill(
            phase=phase,
            available_minutes=available_minutes,
            long_descents=long_descents,
            phase_week_index=phase_week_index,
        )

    if stimulus is TrainingStimulus.AEROBIC_ENDURANCE and available_minutes >= 19:
        # Endurance active : blocs au seuil 1 (SV1), forme tournante.
        rotating = _first_fitting_variant(
            stimulus=stimulus,
            variants=_SV1_VARIANTS,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )
        if rotating is not None:
            return rotating

    if stimulus in {
        TrainingStimulus.AEROBIC_EASY,
        TrainingStimulus.AEROBIC_ENDURANCE,
        TrainingStimulus.LONG_ENDURANCE,
        TrainingStimulus.RECOVERY,
        TrainingStimulus.RACE_SPECIFIC,
    }:
        return WorkStructure(
            structure_type=(
                WorkStructureType.CONTINUOUS
            ),
            stimulus=stimulus,
            available_minutes=available_minutes,
            continuous_minutes=available_minutes,
            description=(
                "Effort continu pendant "
                f"{available_minutes} min."
            ),
        )

    if stimulus in {
        TrainingStimulus.STRENGTH_LOWER_BODY,
        TrainingStimulus.STRENGTH_CORE,
    }:
        return WorkStructure(
            structure_type=(
                WorkStructureType.STRENGTH
            ),
            stimulus=stimulus,
            available_minutes=available_minutes,
            continuous_minutes=available_minutes,
            description=describe_strength_exercises(
                build_strength_exercises(
                    stimulus=stimulus,
                    phase=phase,
                    available_minutes=available_minutes,
                    phase_week_index=phase_week_index,
                ),
                phase=phase,
            ),
        )

    raise ValueError(
        "Aucune structure de travail n'est définie pour "
        f"'{stimulus.value}'."
    )


def _build_threshold(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int,
) -> WorkStructure:
    if available_minutes < 16:
        return _continuous_quality(
            stimulus=TrainingStimulus.THRESHOLD,
            available_minutes=available_minutes,
            label="Seuil continu",
        )

    rotating = _rotating_threshold(
        phase=phase,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
    )
    if rotating is not None:
        return rotating

    if phase in {
        TrainingPhase.FOUNDATION,
        TrainingPhase.BASE,
        TrainingPhase.RETURN_TO_TRAINING,
    }:
        candidates = (
            _minutes_interval(
                repetitions=3,
                work=6,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=2,
                work=8,
                recovery=2,
            ),
        )

    elif phase is TrainingPhase.TAPER:
        if phase_week_index == 1:
            candidates = (
                _minutes_interval(
                    repetitions=3,
                    work=6,
                    recovery=2,
                ),
            )
        else:
            candidates = (
                _minutes_interval(
                    repetitions=2,
                    work=5,
                    recovery=2,
                ),
            )

    elif phase is TrainingPhase.BUILD:
        candidates = (
            # Séance courte : des blocs courts plutôt qu'un bloc unique.
            _minutes_interval(
                repetitions=2,
                work=8,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=6,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=8,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=10,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=2,
                work=12,
                recovery=3,
            ),
        )

    else:
        candidates = (
            # Séance courte : des blocs courts plutôt qu'un bloc unique.
            _minutes_interval(
                repetitions=2,
                work=8,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=6,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=10,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=2,
                work=15,
                recovery=3,
            ),
            _minutes_interval(
                repetitions=3,
                work=12,
                recovery=2,
            ),
        )

    return _best_interval_structure(
        stimulus=TrainingStimulus.THRESHOLD,
        available_minutes=available_minutes,
        candidates=candidates,
        label="Travail au seuil",
    )

def _build_pre_race_activation(
    *,
    available_minutes: int,
) -> WorkStructure:
    """Construit une activation courte avant une course.

    L'objectif n'est pas de créer une charge d'entraînement
    significative, mais de conserver de la mobilité et quelques
    accélérations brèves avant l'épreuve.
    """

    candidates = (
        _seconds_interval(
            repetitions=4,
            work=20,
            recovery=60,
        ),
        _seconds_interval(
            repetitions=3,
            work=20,
            recovery=60,
        ),
        _seconds_interval(
            repetitions=2,
            work=20,
            recovery=60,
        ),
    )

    return _best_interval_structure(
        stimulus=(
            TrainingStimulus.PRE_RACE_ACTIVATION
        ),
        available_minutes=available_minutes,
        candidates=candidates,
        label="Activation pré-course",
    )


def _build_speed_development(
    *,
    available_minutes: int,
    phase_week_index: int,
) -> WorkStructure:
    """Construit un travail de vitesse courte en distance."""

    candidates = (
        (
            8,
            100,
            45,
        ),
        (
            8,
            200,
            60,
        ),
        (
            6,
            300,
            75,
        ),
        (
            6,
            400,
            90,
        ),
        # Ensuite le volume monte, au lieu de servir 6 × 400 m sans fin.
        (
            10,
            200,
            60,
        ),
        (
            8,
            300,
            75,
        ),
        (
            8,
            400,
            90,
        ),
    )

    # Les quatre premières une fois chacune, puis les trois plus longues en boucle.
    done = recent_session_count(TrainingStimulus.SPEED_DEVELOPMENT.value)
    step = phase_week_index if done is None or done >= 4 else min(phase_week_index, done + 1)
    desired_index = step - 1 if step <= 4 else 4 + (step - 5) % 3

    def _total_seconds(
        repetitions: int,
        distance_meters: int,
        recovery_seconds: int,
    ) -> float:
        return (
            repetitions
            * _estimate_speed_repetition_seconds(
                distance_meters
            )
            + max(repetitions - 1, 0) * recovery_seconds
        )

    # Variante prévue pour la semaine, sinon une variante plus courte,
    # puis moins de répétitions : une séance réduite vaut mieux qu'une
    # semaine sans plan.
    chosen = None
    for index in range(desired_index, -1, -1):
        base_repetitions, distance_meters, recovery_seconds = (
            candidates[index]
        )
        for repetitions in range(base_repetitions, 3, -1):
            if (
                _total_seconds(
                    repetitions,
                    distance_meters,
                    recovery_seconds,
                )
                <= available_minutes * 60
            ):
                chosen = (
                    repetitions,
                    distance_meters,
                    recovery_seconds,
                )
                break
        if chosen is not None:
            break

    if chosen is None:
        raise ValueError(
            "La structure de vitesse dépasse le temps disponible."
        )

    repetitions, distance_meters, recovery_seconds = chosen

    interval = WorkInterval(
        repetitions=repetitions,
        work_distance_meters=distance_meters,
        recovery_duration=recovery_seconds,
        recovery_unit=WorkDurationUnit.SECONDS,
    )

    description = (
        f"{repetitions} × {distance_meters} m "
        f"/ récupération {recovery_seconds} s."
    )

    return WorkStructure(
        structure_type=WorkStructureType.REPEATS,
        stimulus=TrainingStimulus.SPEED_DEVELOPMENT,
        available_minutes=available_minutes,
        intervals=(
            interval,
        ),
        description=description,
    )


def _estimate_speed_repetition_seconds(
    distance_meters: int,
) -> int:
    """Estime conservativement la durée d'une répétition métrique.

    Cette estimation sert uniquement au contrôle du budget temporel.
    La cible exacte sera calculée ensuite à partir de la VMA.
    """

    if distance_meters <= 0:
        raise ValueError(
            "La distance doit être positive."
        )

    return max(
        1,
        round(
            distance_meters
            / 4.0
        ),
    )


# --------------------------------------------------------------------
# Variantes VO2max : une forme différente chaque semaine de la phase.
# Chaque variante remplit le temps disponible en ajustant le nombre de
# répétitions (ou la taille de la pyramide), sans complément artificiel.
# --------------------------------------------------------------------


def _repeat_variant(
    *,
    work_seconds: int,
    recovery_seconds: int,
    minimum: int,
    maximum: int,
):
    def build(available_seconds: int) -> tuple[WorkInterval, ...] | None:
        cycle = work_seconds + recovery_seconds
        # Pas de repos après la dernière répétition.
        repetitions = min(
            maximum, (available_seconds + recovery_seconds) // cycle
        )
        if repetitions < minimum:
            return None
        return (
            _duration_interval(
                repetitions=repetitions,
                work_seconds=work_seconds,
                recovery_seconds=recovery_seconds,
            ),
        )

    build.minimum_repetitions = minimum
    return build


# Nombre de séances du même type avant d'atteindre toutes les répétitions.
_SESSIONS_TO_FULL_VOLUME = 3

# Un tour de fartlek seul (6 min de travail) ne fait pas une séance.
_LEAST_SEQUENCE_WORK_SECONDS = 9 * 60


def _progressive(
    intervals: tuple[WorkInterval, ...],
    *,
    stimulus: TrainingStimulus,
    minimum: int | None,
) -> tuple[WorkInterval, ...]:
    """Commence au minimum de répétitions, puis augmente à chaque séance faite."""

    done = recent_session_count(stimulus.value)
    if done is not None and stimulus in (TrainingStimulus.THRESHOLD, TrainingStimulus.VO2MAX):
        # Coureur aguerri que le coach ne connaît pas encore : pas au tout début.
        done = max(done, starting_session_count())
    if done is None or done >= _SESSIONS_TO_FULL_VOLUME:
        return intervals
    if minimum is not None and len(intervals) == 1:
        (interval,) = intervals
        extra = max(0, interval.repetitions - minimum)
        return (
            replace(
                interval,
                repetitions=interval.repetitions
                - extra
                + extra * done // _SESSIONS_TO_FULL_VOLUME,
            ),
        )
    # Pyramide ou fartlek répété : un tour de moins au début.
    for size in range(1, len(intervals) // 2 + 1):
        rounds, rest = divmod(len(intervals), size)
        if rest == 0 and intervals[:size] * rounds == intervals:
            shorter = intervals[: size * (rounds - 1)]
            work = sum(interval.total_work_seconds for interval in shorter)
            return shorter if done < 2 and work >= _LEAST_SEQUENCE_WORK_SECONDS else intervals
    return intervals


def _sequence_seconds(intervals: tuple[WorkInterval, ...]) -> int:
    """Durée réelle d'un enchaînement, repos entre les séries compris."""

    return sum(
        interval.total_duration_seconds for interval in intervals
    ) + sum(interval.recovery_seconds for interval in intervals[:-1])


def _pyramid_variant(
    *,
    steps_by_size: tuple[tuple[int, ...], ...],
    recovery_ratio: float,
    max_rounds: int = 2,
):
    """Pyramide : paliers montants puis descendants (en minutes).

    La plus grande pyramide qui tient est retenue, répétée deux fois
    quand le temps le permet.
    """

    def build(available_seconds: int) -> tuple[WorkInterval, ...] | None:
        options = []
        for steps in steps_by_size:
            pyramid = tuple(
                _duration_interval(
                    repetitions=1,
                    work_seconds=step * 60,
                    recovery_seconds=max(
                        30,
                        int(round(step * 60 * recovery_ratio / 15.0)) * 15,
                    ),
                )
                for step in steps
            )
            for rounds in range(1, max_rounds + 1):
                seconds = _sequence_seconds(pyramid * rounds)
                if seconds <= available_seconds:
                    options.append((seconds, pyramid * rounds))
        if not options:
            return None
        return max(options, key=lambda item: item[0])[1]

    return build


def _fartlek_variant(available_seconds: int) -> tuple[WorkInterval, ...] | None:
    """Fartlek 3-2-1 min répété : allures variées, récupération 1 min."""

    block = (
        _duration_interval(repetitions=1, work_seconds=180, recovery_seconds=60),
        _duration_interval(repetitions=1, work_seconds=120, recovery_seconds=60),
        _duration_interval(repetitions=1, work_seconds=60, recovery_seconds=90),
    )
    rounds = next(
        (
            count
            for count in (3, 2)
            if _sequence_seconds(block * count) <= available_seconds
        ),
        None,
    )
    if rounds is None:
        return None
    return block * rounds


# Le travail utile démarre vers 8 min en base et à 10 min ensuite : en dessous, on
# passe trop peu de temps près de VO2max pour progresser (Wen 2019).
_VO2MAX_BASE_VARIANTS = (
    ("30/30", _repeat_variant(work_seconds=30, recovery_seconds=30, minimum=15, maximum=20)),
    ("1 min / 1 min", _repeat_variant(work_seconds=60, recovery_seconds=60, minimum=8, maximum=12)),
    ("Pyramide", _pyramid_variant(steps_by_size=((1, 2, 3, 2, 1),), recovery_ratio=0.75)),
    ("40/20", _repeat_variant(work_seconds=40, recovery_seconds=20, minimum=12, maximum=18)),
    ("2 min / 1 min 30", _repeat_variant(work_seconds=120, recovery_seconds=90, minimum=5, maximum=8)),
)

_VO2MAX_3_MIN = (
    "3 min / 2 min",
    _repeat_variant(work_seconds=180, recovery_seconds=120, minimum=4, maximum=6),
)
_VO2MAX_4_MIN = (
    "4 min / 3 min",
    _repeat_variant(work_seconds=240, recovery_seconds=180, minimum=3, maximum=5),
)
_VO2MAX_PYRAMID = (
    "Pyramide",
    _pyramid_variant(steps_by_size=((1, 2, 3, 4, 3, 2, 1), (1, 2, 3, 2, 1)), recovery_ratio=0.6),
)
_VO2MAX_FARTLEK = ("Fartlek 3-2-1", _fartlek_variant)

# Développement : des fractions courtes vers les longues.
_VO2MAX_DEVELOPMENT_VARIANTS = (
    ("30/30", _repeat_variant(work_seconds=30, recovery_seconds=30, minimum=20, maximum=24)),
    ("1 min 30 / 1 min", _repeat_variant(work_seconds=90, recovery_seconds=60, minimum=7, maximum=10)),
    _VO2MAX_3_MIN,
    _VO2MAX_PYRAMID,
    ("45/15", _repeat_variant(work_seconds=45, recovery_seconds=15, minimum=14, maximum=18)),
    _VO2MAX_FARTLEK,
    _VO2MAX_4_MIN,
)

# Spécifique : plus de fractions sous 2 min. Les longues font passer plus de
# temps près de VO2max (Buchheit et Laursen 2013, Fleckenstein 2024).
_VO2MAX_SPECIFIC_VARIANTS = (
    _VO2MAX_3_MIN,
    _VO2MAX_FARTLEK,
    _VO2MAX_4_MIN,
    _VO2MAX_PYRAMID,
    ("2 min / 1 min 30", _repeat_variant(work_seconds=120, recovery_seconds=90, minimum=6, maximum=8)),
)


def _duration_interval(
    *,
    repetitions: int,
    work_seconds: int,
    recovery_seconds: int,
) -> WorkInterval:
    if work_seconds % 60 == 0 and recovery_seconds % 60 == 0:
        return _minutes_interval(
            repetitions=repetitions,
            work=work_seconds // 60,
            recovery=recovery_seconds // 60,
        )
    return _seconds_interval(
        repetitions=repetitions,
        work=work_seconds,
        recovery=recovery_seconds,
    )


def _rotating_vo2max(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int,
) -> WorkStructure | None:
    if phase is TrainingPhase.BASE:
        variants = _VO2MAX_BASE_VARIANTS
    elif phase is TrainingPhase.BUILD:
        variants = _VO2MAX_DEVELOPMENT_VARIANTS
    elif phase is TrainingPhase.SPECIFIC:
        variants = _VO2MAX_SPECIFIC_VARIANTS
    else:
        return None

    return _first_fitting_variant(
        stimulus=TrainingStimulus.VO2MAX,
        variants=variants,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
    )


# Seuil 2 (SV2) : effort soutenu, environ l'allure tenue une heure en course.
_THRESHOLD_BASE_VARIANTS = (
    ("Seuil fractionné", _repeat_variant(work_seconds=360, recovery_seconds=120, minimum=3, maximum=4)),
    ("Seuil court", _repeat_variant(work_seconds=300, recovery_seconds=90, minimum=3, maximum=5)),
    ("Seuil long", _repeat_variant(work_seconds=600, recovery_seconds=180, minimum=2, maximum=2)),
    ("Seuil moyen", _repeat_variant(work_seconds=480, recovery_seconds=120, minimum=2, maximum=3)),
)

_THRESHOLD_DEVELOPMENT_VARIANTS = (
    ("Seuil long", _repeat_variant(work_seconds=600, recovery_seconds=120, minimum=2, maximum=3)),
    ("Seuil 2 × 15", _repeat_variant(work_seconds=900, recovery_seconds=180, minimum=2, maximum=2)),
    ("Seuil 8 min", _repeat_variant(work_seconds=480, recovery_seconds=120, minimum=3, maximum=4)),
    ("Seuil 5 min", _repeat_variant(work_seconds=300, recovery_seconds=60, minimum=4, maximum=6)),
    ("Seuil très long", _repeat_variant(work_seconds=720, recovery_seconds=150, minimum=2, maximum=3)),
    ("Seuil en courtes fractions", _repeat_variant(work_seconds=240, recovery_seconds=60, minimum=5, maximum=6)),
    ("Pyramide au seuil", _pyramid_variant(steps_by_size=((6, 8, 10, 8, 6), (5, 8, 5)), recovery_ratio=0.25, max_rounds=1)),
)

# Seuil 1 (SV1) : endurance active, nettement plus soutenue que le footing
# mais encore loin de l'essoufflement ; blocs longs, récupérations courtes.
_SV1_VARIANTS = (
    ("Seuil 1 en blocs", _repeat_variant(work_seconds=600, recovery_seconds=120, minimum=2, maximum=3)),
    ("Seuil 1 long", _repeat_variant(work_seconds=900, recovery_seconds=180, minimum=2, maximum=2)),
    ("Seuil 1 court", _repeat_variant(work_seconds=480, recovery_seconds=90, minimum=2, maximum=4)),
    ("Seuil 1 très long", _repeat_variant(work_seconds=1200, recovery_seconds=180, minimum=2, maximum=2)),
    ("Seuil 1 fractionné", _repeat_variant(work_seconds=360, recovery_seconds=60, minimum=3, maximum=5)),
    # Sortie rythme : un seul bloc continu, pour apprendre à tenir longtemps.
    ("Sortie rythme 30 min", _repeat_variant(work_seconds=1800, recovery_seconds=60, minimum=1, maximum=1)),
    ("Sortie rythme 40 min", _repeat_variant(work_seconds=2400, recovery_seconds=60, minimum=1, maximum=1)),
)

# Côtes et descentes : une forme différente chaque semaine de la phase.
_UPHILL_THRESHOLD_BASE_VARIANTS = (
    ("Montées moyennes", _repeat_variant(work_seconds=240, recovery_seconds=120, minimum=3, maximum=4)),
    ("Montées longues", _repeat_variant(work_seconds=360, recovery_seconds=180, minimum=2, maximum=3)),
    ("Montées courtes", _repeat_variant(work_seconds=180, recovery_seconds=120, minimum=4, maximum=5)),
)
_UPHILL_THRESHOLD_DEVELOPMENT_VARIANTS = (
    ("Montées moyennes", _repeat_variant(work_seconds=300, recovery_seconds=180, minimum=3, maximum=4)),
    ("Montées longues", _repeat_variant(work_seconds=480, recovery_seconds=180, minimum=2, maximum=3)),
    ("Montées très longues", _repeat_variant(work_seconds=600, recovery_seconds=240, minimum=2, maximum=3)),
    ("Montées courtes", _repeat_variant(work_seconds=180, recovery_seconds=120, minimum=5, maximum=6)),
)
_UPHILL_THRESHOLD_LONG_CLIMB_VARIANTS = (
    ("Longues montées", _repeat_variant(work_seconds=900, recovery_seconds=240, minimum=2, maximum=2)),
    ("Très longues montées", _repeat_variant(work_seconds=1200, recovery_seconds=300, minimum=2, maximum=2)),
)
_UPHILL_STRENGTH_VARIANTS = (
    ("Côtes courtes", _repeat_variant(work_seconds=30, recovery_seconds=60, minimum=6, maximum=10)),
    ("Côtes moyennes", _repeat_variant(work_seconds=45, recovery_seconds=75, minimum=6, maximum=10)),
    ("Côtes longues", _repeat_variant(work_seconds=60, recovery_seconds=90, minimum=5, maximum=8)),
    ("Côtes très longues", _repeat_variant(work_seconds=120, recovery_seconds=120, minimum=4, maximum=6)),
    ("Sprints en côte", _repeat_variant(work_seconds=15, recovery_seconds=90, minimum=6, maximum=10)),
)
_DOWNHILL_VARIANTS = (
    ("Descentes moyennes", _repeat_variant(work_seconds=180, recovery_seconds=180, minimum=3, maximum=5)),
    ("Descentes longues", _repeat_variant(work_seconds=300, recovery_seconds=240, minimum=3, maximum=4)),
    ("Descentes courtes", _repeat_variant(work_seconds=90, recovery_seconds=120, minimum=6, maximum=8)),
)
_DOWNHILL_LONG_VARIANTS = (
    ("Longues descentes", _repeat_variant(work_seconds=360, recovery_seconds=300, minimum=3, maximum=3)),
    ("Très longues descentes", _repeat_variant(work_seconds=480, recovery_seconds=360, minimum=2, maximum=3)),
)


def _rotating_threshold(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int,
) -> WorkStructure | None:
    if phase is TrainingPhase.BASE:
        variants = _THRESHOLD_BASE_VARIANTS
    elif phase in {TrainingPhase.BUILD, TrainingPhase.SPECIFIC}:
        variants = _THRESHOLD_DEVELOPMENT_VARIANTS
    else:
        return None
    return _first_fitting_variant(
        stimulus=TrainingStimulus.THRESHOLD,
        variants=variants,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
    )


def _first_fitting_variant(
    *,
    stimulus: TrainingStimulus,
    variants,
    available_minutes: int,
    phase_week_index: int,
    structure_type: WorkStructureType = WorkStructureType.INTERVALS,
) -> WorkStructure | None:
    """Variante de la semaine parmi celles qui tiennent dans le temps.

    La rotation ne tourne que sur les formes possibles : sinon une séance de
    55 min recevait trois semaines de suite la même, la seule à tenir.
    """

    available_seconds = available_minutes * 60
    # Préférences de l'athlète : à éviter retirés, favoris plus fréquents.
    variants = rotation(variants, lambda variant: variant[0])
    possible = [variant for variant in variants if variant[1](available_seconds) is not None]
    if not possible:
        return None
    start = (phase_week_index - 1) % len(possible)
    ordered = possible[start:] + possible[:start]
    if (
        stimulus is TrainingStimulus.DOWNHILL_SPECIFICITY
        and recent_session_count(stimulus.value) == 0
    ):
        # Première séance de descente : la forme la plus courte, les
        # cuisses n'y sont pas encore habituées.
        ordered = sorted(
            ordered,
            key=lambda variant: sum(
                interval.total_work_seconds
                for interval in _progressive(
                    variant[1](available_seconds) or (),
                    stimulus=stimulus,
                    minimum=getattr(variant[1], "minimum_repetitions", None),
                )
            ),
        )
    fitting = [
        (name, build, intervals)
        for name, build in ordered
        if (intervals := build(available_seconds)) is not None
    ]
    # Deux séances de la semaine n'ont jamais la même durée de répétition : une
    # autre forme d'abord, sinon la même avec des répétitions plus courtes.
    different = [
        item
        for item in fitting
        if not format_already_planned(work_seconds_of(item[2]))
    ]
    for name, build, intervals in different or fitting:
        intervals = _progressive(
            intervals,
            stimulus=stimulus,
            minimum=getattr(build, "minimum_repetitions", None),
        )
        if not different and len(intervals) == 1:
            intervals = (_with_another_duration(intervals[0], available_seconds),)
        return WorkStructure(
            structure_type=structure_type,
            stimulus=stimulus,
            available_minutes=available_minutes,
            intervals=intervals,
            description=_format_variant_description(name, intervals),
        )
    return None


def work_seconds_of(intervals: tuple[WorkInterval, ...]) -> frozenset[int]:
    """Durées de répétition ; vide pour une pyramide ou un fartlek."""

    seconds = {
        value
        for interval in intervals
        if (value := _interval_seconds(interval.work_duration, interval.work_unit))
    }
    return frozenset(seconds) if len(seconds) == 1 else frozenset()


def _with_another_duration(
    interval: WorkInterval,
    available_seconds: int,
) -> WorkInterval:
    """Même séance, répétitions un peu plus courtes que celles déjà prévues."""

    work = _interval_seconds(interval.work_duration, interval.work_unit)
    if not work or interval.recovery_duration is None:
        return interval
    recovery = _interval_seconds(interval.recovery_duration, interval.recovery_unit) or 0
    step = 60 if work >= 180 else 15
    best = interval
    best_work = 0
    for seconds in range(work - step, max(step, work // 2) - 1, -step):
        if format_already_planned(frozenset({seconds})):
            continue
        # Jamais plus de travail que la séance d'origine.
        repetitions = min(
            (available_seconds + recovery) // (seconds + recovery),
            interval.total_work_seconds // seconds,
        )
        if repetitions >= 2 and repetitions * seconds > best_work:
            best_work = repetitions * seconds
            best = _duration_interval(
                repetitions=repetitions,
                work_seconds=seconds,
                recovery_seconds=recovery,
            )
    return best


def _interval_seconds(
    value: int | None,
    unit: WorkDurationUnit | None,
) -> int | None:
    if value is None or unit is None:
        return None
    return value * 60 if unit is WorkDurationUnit.MINUTES else value


def _format_seconds(seconds: int) -> str:
    minutes, rest = divmod(seconds, 60)
    if minutes == 0:
        return f"{rest} s"
    return f"{minutes} min {rest:02d}" if rest else f"{minutes} min"


def _format_variant_description(
    name: str,
    intervals: tuple[WorkInterval, ...],
) -> str:
    # Motif répété (pyramide doublée, fartlek) : décrit une seule fois.
    pattern = intervals
    for size in range(1, len(intervals) // 2 + 1):
        if len(intervals) % size == 0 and intervals[:size] * (
            len(intervals) // size
        ) == intervals:
            pattern = intervals[:size]
            break
    rounds = len(intervals) // len(pattern)

    parts = []
    for interval in pattern:
        work = _interval_seconds(interval.work_duration, interval.work_unit)
        recovery = _interval_seconds(
            interval.recovery_duration,
            interval.recovery_unit,
        )
        text = _format_seconds(work or 0)
        if recovery:
            text += f" (récup. {_format_seconds(recovery)})"
        parts.append(text)

    if len(pattern) == 1:
        interval = pattern[0]
        work = _interval_seconds(interval.work_duration, interval.work_unit)
        recovery = _interval_seconds(
            interval.recovery_duration,
            interval.recovery_unit,
        )
        text = f"{interval.repetitions * rounds} × {_format_seconds(work or 0)}"
        if recovery:
            text += f" / récupération {_format_seconds(recovery)}"
        return f"{name} : {text}."

    prefix = f"{rounds} × [" if rounds > 1 else ""
    suffix = "]" if rounds > 1 else ""
    return f"{name} : {prefix}" + ", ".join(parts) + f"{suffix}."


def _build_vo2max(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int,
) -> WorkStructure:
    rotating = _rotating_vo2max(
        phase=phase,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
    )
    if rotating is not None:
        return rotating

    if phase is TrainingPhase.BASE:
        # Créneau trop court pour les formes de la base : 30/30 tant que ça tient.
        short = _repeat_variant(
            work_seconds=30, recovery_seconds=30, minimum=2, maximum=14
        )(available_minutes * 60)
        if short is not None:
            return WorkStructure(
                structure_type=WorkStructureType.INTERVALS,
                stimulus=TrainingStimulus.VO2MAX,
                available_minutes=available_minutes,
                intervals=short,
                description=_format_variant_description("30/30", short),
            )

    if phase in {
        TrainingPhase.FOUNDATION,
        TrainingPhase.RETURN_TO_TRAINING,
    }:
        candidates = (
            _seconds_interval(
                repetitions=10,
                work=60,
                recovery=60,
            ),
            _seconds_interval(
                repetitions=8,
                work=90,
                recovery=90,
            ),
            _minutes_interval(
                repetitions=5,
                work=3,
                recovery=2,
            ),
        )

    else:
        candidates = (
            _seconds_interval(
                repetitions=8,
                work=90,
                recovery=60,
            ),
            _minutes_interval(
                repetitions=5,
                work=3,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=5,
                work=4,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=6,
                work=3,
                recovery=2,
            ),
        )

    return _best_interval_structure(
        stimulus=TrainingStimulus.VO2MAX,
        available_minutes=available_minutes,
        candidates=candidates,
        label="Intervalles VO2max",
    )


def _build_uphill_threshold(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    long_climbs: bool = False,
    phase_week_index: int = 1,
) -> WorkStructure:
    if phase in {TrainingPhase.FOUNDATION, TrainingPhase.BASE}:
        variants = _UPHILL_THRESHOLD_BASE_VARIANTS
    elif phase in _COURSE_SPECIFIC_PHASES:
        variants = _UPHILL_THRESHOLD_DEVELOPMENT_VARIANTS
        if long_climbs:
            # Course aux longues montées : une semaine sur deux, des blocs
            # aussi longs que les montées du jour J.
            variants = tuple(
                item
                for pair in zip(_UPHILL_THRESHOLD_LONG_CLIMB_VARIANTS * 2, variants)
                for item in pair
            )
    else:
        variants = ()
    if variants:
        rotating = _first_fitting_variant(
            stimulus=TrainingStimulus.UPHILL_THRESHOLD,
            variants=variants,
            available_minutes=available_minutes,
            phase_week_index=phase_week_index,
        )
        if rotating is not None:
            return rotating
    if phase in {
        TrainingPhase.FOUNDATION,
        TrainingPhase.BASE,
    }:
        candidates = (
            _minutes_interval(
                repetitions=4,
                work=4,
                recovery=2,
            ),
            _minutes_interval(
                repetitions=3,
                work=6,
                recovery=3,
            ),
        )

    else:
        candidates = (
            _minutes_interval(
                repetitions=4,
                work=5,
                recovery=3,
            ),
            _minutes_interval(
                repetitions=3,
                work=8,
                recovery=3,
            ),
            _minutes_interval(
                repetitions=3,
                work=10,
                recovery=4,
            ),
        )

    # Course aux longues montées : blocs plus longs en développement et
    # en spécifique, pour tenir l'effort aussi longtemps que le jour J.
    if long_climbs and phase in _COURSE_SPECIFIC_PHASES:
        candidates = (
            *candidates,
            _minutes_interval(
                repetitions=2,
                work=15,
                recovery=4,
            ),
            _minutes_interval(
                repetitions=2,
                work=20,
                recovery=5,
            ),
        )

    return _best_interval_structure(
        stimulus=TrainingStimulus.UPHILL_THRESHOLD,
        available_minutes=available_minutes,
        candidates=candidates,
        label="Montées soutenues",
    )


def _build_uphill_strength(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int = 1,
) -> WorkStructure:
    del phase
    rotating = _first_fitting_variant(
        stimulus=TrainingStimulus.UPHILL_STRENGTH,
        variants=_UPHILL_STRENGTH_VARIANTS,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
        structure_type=WorkStructureType.REPEATS,
    )
    if rotating is not None:
        return rotating

    candidates = (
        _seconds_interval(
            repetitions=10,
            work=30,
            recovery=60,
        ),
        _seconds_interval(
            repetitions=10,
            work=45,
            recovery=75,
        ),
        _seconds_interval(
            repetitions=8,
            work=60,
            recovery=90,
        ),
        _minutes_interval(
            repetitions=6,
            work=2,
            recovery=2,
        ),
    )

    return _best_interval_structure(
        stimulus=TrainingStimulus.UPHILL_STRENGTH,
        available_minutes=available_minutes,
        candidates=candidates,
        label="Répétitions de force en montée",
        structure_type=WorkStructureType.REPEATS,
    )


# Circuit chaise-côte : (tours, secondes de chaise), un cran de plus à
# chaque circuit réellement fait.
_WALL_SIT_PROGRESSION = (
    (8, 45),
    (10, 45),
    (8, 60),
    (10, 60),
    (12, 60),
)


def _build_uphill_strength_endurance(
    *,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int = 1,
) -> WorkStructure:
    """Construit un circuit de force-endurance en côte.

    Le circuit associe une pré-fatigue isométrique, une course en
    montée et une récupération active en descente.

    Les tours et la durée de chaise suivent ``_WALL_SIT_PROGRESSION``.
    BUILD : 45 s de côte et 1 min de descente ; SPECIFIC : 1 min de côte et
    1 min 30 de descente.
    """

    done = recent_session_count(
        TrainingStimulus.UPHILL_STRENGTH_ENDURANCE.value
    )
    level = done if done is not None else phase_week_index - 1
    target_rounds, wall_sit_seconds = _WALL_SIT_PROGRESSION[
        min(max(level, 0), len(_WALL_SIT_PROGRESSION) - 1)
    ]

    if phase is TrainingPhase.SPECIFIC:
        work_seconds = 60
        recovery_seconds = 90
    else:
        work_seconds = 45
        recovery_seconds = 60

    steps = (
        CircuitStep(
            step_type=CircuitStepType.STRENGTH,
            duration_seconds=wall_sit_seconds,
            description="Chaise isométrique",
        ),
        CircuitStep(
            step_type=CircuitStepType.WORK,
            duration_seconds=work_seconds,
            description="Course en côte",
        ),
        CircuitStep(
            step_type=CircuitStepType.RECOVERY,
            duration_seconds=recovery_seconds,
            description="Récupération active en descente",
        ),
    )

    cycle_duration_seconds = sum(
        step.duration_seconds
        for step in steps
    )

    available_seconds = (
        available_minutes
        * 60
    )

    repetitions = min(
        target_rounds,
        available_seconds // cycle_duration_seconds,
    )

    if repetitions < 2:
        return _continuous_quality(
            stimulus=(
                TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
            ),
            available_minutes=available_minutes,
            label="Force-endurance en côte",
        )

    circuit = WorkCircuit(
        repetitions=repetitions,
        steps=steps,
    )

    description = (
        f"{circuit.repetitions} × "
        f"{_format_seconds(wall_sit_seconds)} chaise isométrique + "
        f"{work_seconds} s course en côte + "
        f"{recovery_seconds} s récupération "
        "active en descente."
    )

    return WorkStructure(
        structure_type=WorkStructureType.CIRCUIT,
        stimulus=(
            TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
        ),
        available_minutes=available_minutes,
        circuit=circuit,
        description=description,
    )


def _build_downhill(
    *,
    available_minutes: int,
    phase: TrainingPhase | None = None,
    long_descents: bool = False,
    phase_week_index: int = 1,
) -> WorkStructure:
    variants = _DOWNHILL_VARIANTS
    if long_descents and phase in _COURSE_SPECIFIC_PHASES:
        variants = tuple(
            item
            for pair in zip(_DOWNHILL_LONG_VARIANTS, variants)
            for item in pair
        ) + variants[len(_DOWNHILL_LONG_VARIANTS):]
    rotating = _first_fitting_variant(
        stimulus=TrainingStimulus.DOWNHILL_SPECIFICITY,
        variants=variants,
        available_minutes=available_minutes,
        phase_week_index=phase_week_index,
        structure_type=WorkStructureType.TECHNICAL,
    )
    if rotating is not None:
        return rotating
    candidates: tuple[WorkInterval, ...] = (
        _minutes_interval(
            repetitions=4,
            work=3,
            recovery=3,
        ),
        _minutes_interval(
            repetitions=5,
            work=3,
            recovery=3,
        ),
        _minutes_interval(
            repetitions=4,
            work=5,
            recovery=4,
        ),
    )

    # Course aux longues descentes : descentes plus longues pour habituer
    # les cuisses à l'excentrique prolongé.
    if long_descents and phase in _COURSE_SPECIFIC_PHASES:
        candidates = (
            *candidates,
            _minutes_interval(
                repetitions=3,
                work=6,
                recovery=5,
            ),
            _minutes_interval(
                repetitions=3,
                work=8,
                recovery=6,
            ),
        )

    return _best_interval_structure(
        stimulus=TrainingStimulus.DOWNHILL_SPECIFICITY,
        available_minutes=available_minutes,
        candidates=candidates,
        label="Descentes techniques",
        structure_type=WorkStructureType.TECHNICAL,
    )


def _continuous_quality(
    *,
    stimulus: TrainingStimulus,
    available_minutes: int,
    label: str,
) -> WorkStructure:
    return WorkStructure(
        structure_type=(
            WorkStructureType.CONTINUOUS
        ),
        stimulus=stimulus,
        available_minutes=available_minutes,
        continuous_minutes=available_minutes,
        description=(
            f"{label} pendant "
            f"{available_minutes} min."
        ),
    )


def _fit_interval_to_available_time(
    *,
    interval: WorkInterval,
    available_seconds: int,
    minimum_repetitions: int = 2,
) -> WorkInterval | None:
    """Réduit uniquement le nombre de répétitions pour tenir dans le temps."""

    for repetitions in range(
        interval.repetitions,
        minimum_repetitions - 1,
        -1,
    ):
        candidate = WorkInterval(
            repetitions=repetitions,
            work_duration=interval.work_duration,
            work_unit=interval.work_unit,
            recovery_duration=interval.recovery_duration,
            recovery_unit=interval.recovery_unit,
        )

        if (
            candidate.total_duration_seconds
            <= available_seconds
        ):
            return candidate

    return None


def _best_interval_structure(
    *,
    stimulus: TrainingStimulus,
    available_minutes: int,
    candidates: tuple[
        WorkInterval,
        ...,
    ],
    label: str,
    structure_type: WorkStructureType = (
        WorkStructureType.INTERVALS
    ),
) -> WorkStructure:
    available_seconds = (
        available_minutes
        * 60
    )

    compatible = tuple(
        candidate
        for candidate in candidates
        if (
            candidate.total_duration_seconds
            <= available_seconds
        )
    )

    if not compatible:
        fitted = tuple(
            candidate
            for candidate in (
                _fit_interval_to_available_time(
                    interval=source,
                    available_seconds=available_seconds,
                )
                for source in candidates
            )
            if candidate is not None
        )

        if fitted:
            compatible = fitted
        else:
            return _continuous_quality(
                stimulus=stimulus,
                available_minutes=available_minutes,
                label=label,
            )

    different = tuple(
        item
        for item in compatible
        if not format_already_planned(work_seconds_of((item,)))
    )
    selected = max(
        different or compatible,
        key=lambda item: (
            item.total_work_seconds,
            item.total_duration_seconds,
        ),
    )
    if not different:
        selected = _with_another_duration(selected, available_seconds)

    description = (
        _format_interval_description(
            selected
        )
    )

    return WorkStructure(
        structure_type=structure_type,
        stimulus=stimulus,
        available_minutes=available_minutes,
        intervals=(
            selected,
        ),
        description=description,
    )


def _minutes_interval(
    *,
    repetitions: int,
    work: int,
    recovery: int,
) -> WorkInterval:
    return WorkInterval(
        repetitions=repetitions,
        work_duration=work,
        work_unit=WorkDurationUnit.MINUTES,
        recovery_duration=recovery,
        recovery_unit=WorkDurationUnit.MINUTES,
    )


def _seconds_interval(
    *,
    repetitions: int,
    work: int,
    recovery: int,
) -> WorkInterval:
    return WorkInterval(
        repetitions=repetitions,
        work_duration=work,
        work_unit=WorkDurationUnit.SECONDS,
        recovery_duration=recovery,
        recovery_unit=WorkDurationUnit.SECONDS,
    )


def _duration_to_seconds(
    *,
    value: int,
    unit: WorkDurationUnit,
) -> int:
    if unit is WorkDurationUnit.SECONDS:
        return value

    return (
        value
        * 60
    )


def _format_interval_description(
    interval: WorkInterval,
) -> str:
    work_details: list[str] = []
    if interval.work_distance_meters is not None:
        work_details.append(f"{interval.work_distance_meters} m")
    if interval.work_elevation_gain_meters is not None:
        work_details.append(f"{interval.work_elevation_gain_meters} m D+")
    if interval.work_duration is not None and interval.work_unit is not None:
        work_details.append(
            _format_duration(interval.work_duration, interval.work_unit)
        )
    work = " / ".join(work_details) or "travail"

    recovery_details: list[str] = []
    if interval.recovery_duration is not None and interval.recovery_unit is not None:
        recovery_details.append(
            _format_duration(interval.recovery_duration, interval.recovery_unit)
        )
    if interval.recovery_distance_meters is not None:
        recovery_details.append(f"{interval.recovery_distance_meters} m")
    if interval.recovery_elevation_gain_meters is not None:
        recovery_details.append(f"{interval.recovery_elevation_gain_meters} m D+")

    recovery = (
        " / récupération " + " / ".join(recovery_details)
        if recovery_details
        else ""
    )
    return f"{interval.repetitions} × {work}{recovery}."


def _format_duration(
    value: int,
    unit: WorkDurationUnit,
) -> str:
    if unit is WorkDurationUnit.SECONDS:
        return (
            f"{value} s"
        )

    return (
        f"{value} min"
    )
