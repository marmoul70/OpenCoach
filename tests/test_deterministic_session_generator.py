from opencoach.planning.sessions.generator_port import (
    SessionGeneratorPort,
    SessionGenerationRequest,
)
from opencoach.planning.sessions.generators import (
    SESSION_RECIPES,
    DeterministicSessionGenerator,
    validate_session_recipe_catalog,
)
from opencoach.planning.sessions.intent import (
    SessionIntent,
    SessionIntentImportance,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.schedule_types import (
    FatigueBudget,
    Weekday,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)
from opencoach.planning.sessions.prescription import (
    IntensityReference,
    WorkStructureType,
    WorkDurationUnit,
)

def create_request(
    *,
    primary_stimulus=(
        TrainingStimulus.LONG_ENDURANCE
    ),
    secondary_stimuli=(),
    importance=SessionIntentImportance.KEY,
    minimum=120,
    maximum=180,
    available=180,
    required_modalities=(
        TrainingModality.TRAIL_RUNNING,
    ),
    preferred_modalities=(),
) -> SessionGenerationRequest:
    intent = SessionIntent(
        primary_stimulus=primary_stimulus,
        secondary_stimuli=secondary_stimuli,
        importance=importance,
        specificity=SpecificityLevel.HIGH,
        substitution=(
            SubstitutionPolicy.FORBIDDEN
            if required_modalities
            else SubstitutionPolicy.ALLOWED
        ),
        preferred_modalities=(
            preferred_modalities
        ),
        required_modalities=(
            required_modalities
        ),
        duration_min_minutes=minimum,
        duration_max_minutes=maximum,
    )

    slot = WeeklySessionIntentSlot(
        slot_id="sunday-key",
        day=Weekday.SUNDAY,
        intent=intent,
        fatigue_budget=FatigueBudget.HIGH,
        duration_available_minutes=available,
    )

    return SessionGenerationRequest(
        phase=TrainingPhase.SPECIFIC,
        slot=slot,
        target_load=500.0,
    )


def test_catalog_covers_every_training_stimulus() -> None:
    validate_session_recipe_catalog()

    assert set(
        SESSION_RECIPES
    ) == set(
        TrainingStimulus
    )


def test_generator_implements_session_generator_port() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    assert isinstance(
        generator,
        SessionGeneratorPort,
    )


def test_long_endurance_uses_midpoint_duration() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    assert proposal.title == "Sortie longue"

    assert (
        proposal.modality
        is TrainingModality.TRAIL_RUNNING
    )

    assert proposal.duration_minutes == 150

    assert (
        proposal.covered_stimuli
        == (
            TrainingStimulus.LONG_ENDURANCE,
        )
    )

    assert sum(
        block.duration_minutes
        for block in proposal.blocks
    ) == 150


def test_generator_covers_secondary_stimuli() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            secondary_stimuli=(
                TrainingStimulus.UPHILL_STRENGTH,
                TrainingStimulus.DOWNHILL_SPECIFICITY,
            ),
        ),
    )

    assert (
        proposal.covered_stimuli
        == (
            TrainingStimulus.LONG_ENDURANCE,
            TrainingStimulus.UPHILL_STRENGTH,
            TrainingStimulus.DOWNHILL_SPECIFICITY,
        )
    )
    assert any(
        "montée" in note.lower()
        for note in proposal.coach_notes
    )
    assert any(
        "descente" in note.lower()
        for note in proposal.coach_notes
    )



def test_every_secondary_stimulus_produces_explicit_coach_guidance() -> None:
    secondary_stimuli = tuple(
        stimulus
        for stimulus in TrainingStimulus
        if stimulus is not TrainingStimulus.LONG_ENDURANCE
    )

    proposal = DeterministicSessionGenerator().generate_session(
        request=create_request(
            secondary_stimuli=secondary_stimuli,
        ),
    )

    guidance = tuple(
        note
        for note in proposal.coach_notes
        if note.startswith("Stimulus complémentaire")
    )

    assert len(guidance) == len(secondary_stimuli)
    assert len(set(guidance)) == len(secondary_stimuli)
    assert any("seuil en montée" in note.lower() for note in guidance)
    assert any("puissance aérobie" in note.lower() for note in guidance)
    assert any("activation pré-course" in note.lower() for note in guidance)


def test_required_modality_has_priority() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            required_modalities=(
                TrainingModality.TRAIL_RUNNING,
            ),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        ),
    )

    assert (
        proposal.modality
        is TrainingModality.TRAIL_RUNNING
    )


def test_preferred_modality_is_used_without_requirement() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.AEROBIC_EASY
            ),
            importance=(
                SessionIntentImportance.SUPPORT
            ),
            minimum=None,
            maximum=None,
            available=60,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.CYCLING,
            ),
        ),
    )

    assert (
        proposal.modality
        is TrainingModality.CYCLING
    )

    assert proposal.duration_minutes == 45


def test_recipe_default_modality_is_fallback() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.STRENGTH_CORE
            ),
            importance=(
                SessionIntentImportance.SUPPORT
            ),
            minimum=None,
            maximum=None,
            available=60,
            required_modalities=(),
            preferred_modalities=(),
        ),
    )

    assert (
        proposal.modality
        is TrainingModality.STRENGTH
    )



def test_pre_race_activation_preserves_easy_time_around_short_repetitions() -> None:
    proposal = DeterministicSessionGenerator().generate_session(
        request=create_request(
            primary_stimulus=TrainingStimulus.PRE_RACE_ACTIVATION,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=45,
            available=45,
            required_modalities=(),
            preferred_modalities=(TrainingModality.RUNNING,),
        ),
    )

    phases = [block.phase for block in proposal.blocks]
    assert phases == ["warmup", "main", "easy", "cooldown"]
    assert sum(block.duration_minutes or 0 for block in proposal.blocks) == 45
    assert proposal.work_structure is not None
    assert proposal.work_structure.intervals
    assert proposal.work_structure.planned_minutes < 30
    assert proposal.blocks[2].duration_minutes is not None
    assert proposal.blocks[2].duration_minutes > 0


def test_recovery_session_uses_single_block() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.RECOVERY
            ),
            importance=(
                SessionIntentImportance.SUPPORT
            ),
            minimum=30,
            maximum=40,
            available=40,
            required_modalities=(),
        ),
    )

    assert proposal.duration_minutes == 35

    assert len(
        proposal.blocks
    ) == 1

    assert (
        proposal.blocks[0].duration_minutes
        == 35
    )


def test_available_duration_caps_generated_duration() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            minimum=120,
            maximum=180,
            available=130,
        ),
    )

    assert proposal.duration_minutes == 130


def test_notes_identify_python_generation() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    assert any(
        "Python OpenCoach"
        in note
        for note in proposal.coach_notes
    )



def test_generated_session_contains_intensity_prescription() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    assert (
        proposal.intensity_prescription
        is not None
    )

    assert (
        proposal.intensity_prescription.stimulus
        is TrainingStimulus.LONG_ENDURANCE
    )


def test_generator_uses_rpe_without_physiology() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    prescription = (
        proposal.intensity_prescription
    )

    assert prescription is not None

    assert (
        prescription.primary_target.reference
        is IntensityReference.RPE
    )

    assert (
        prescription.primary_target.minimum
        == 3
    )

    assert (
        prescription.primary_target.maximum
        == 4
    )


def test_generator_reports_missing_physiological_calibration() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    assert any(
        "calibration"
        in note.lower()
        for note in proposal.coach_notes
    )

def test_generated_session_contains_work_structure() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(),
    )

    assert proposal.work_structure is not None

    assert (
        proposal.work_structure.stimulus
        is TrainingStimulus.LONG_ENDURANCE
    )

    assert (
        proposal.work_structure.structure_type
        is WorkStructureType.CONTINUOUS
    )


def test_threshold_session_contains_real_intervals() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.THRESHOLD
            ),
            minimum=70,
            maximum=70,
            available=70,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        ),
    )

    structure = proposal.work_structure

    assert structure is not None

    assert (
        structure.structure_type
        is WorkStructureType.INTERVALS
    )

    assert structure.intervals

    interval = structure.intervals[0]

    assert interval.repetitions >= 2

    assert (
        interval.work_unit
        is WorkDurationUnit.MINUTES
    )

    assert interval.work_duration >= 8

    assert (
        interval.total_duration_minutes
        <= structure.available_minutes
    )


def test_threshold_blocks_preserve_total_session_duration() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.THRESHOLD
            ),
            minimum=70,
            maximum=70,
            available=70,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        ),
    )

    assert sum(
        block.duration_minutes
        for block in proposal.blocks
    ) == 70


def test_threshold_main_block_contains_structure_description() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.THRESHOLD
            ),
            minimum=70,
            maximum=70,
            available=70,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        ),
    )

    main_block = next(
        block
        for block in proposal.blocks
        if block.name == "Bloc seuil"
    )

    assert "×" in main_block.description

    assert "récupération" in (
        main_block.description.lower()
    )


def test_unused_quality_time_becomes_easy_complement() -> None:
    generator = (
        DeterministicSessionGenerator()
    )

    proposal = generator.generate_session(
        request=create_request(
            primary_stimulus=(
                TrainingStimulus.THRESHOLD
            ),
            minimum=70,
            maximum=70,
            available=70,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        ),
    )

    assert any(
        block.name == "Footing facile"
        for block in proposal.blocks
    )

def test_session_coach_request_exposes_phase_week_index() -> None:
    base_request = create_request(
        primary_stimulus=TrainingStimulus.VO2MAX,
        minimum=30,
        maximum=60,
        available=60,
        required_modalities=(),
        preferred_modalities=(
            TrainingModality.RUNNING,
        ),
    )

    request = SessionGenerationRequest(
        phase=TrainingPhase.BASE,
        slot=base_request.slot,
        target_load=base_request.target_load,
        phase_week_index=3,
    )

    assert request.phase_week_index == 3


def test_base_vo2max_progresses_with_phase_week_index() -> None:
    generator = DeterministicSessionGenerator()

    descriptions = []

    for phase_week_index in (
        1,
        2,
        3,
    ):
        base_request = create_request(
            primary_stimulus=TrainingStimulus.VO2MAX,
            minimum=45,
            maximum=45,
            available=45,
            required_modalities=(),
            preferred_modalities=(
                TrainingModality.RUNNING,
            ),
        )

        request = SessionGenerationRequest(
            phase=TrainingPhase.BASE,
            slot=base_request.slot,
            target_load=base_request.target_load,
            planned_duration_minutes=45,
            phase_week_index=phase_week_index,
        )

        proposal = generator.generate_session(
            request=request,
        )

        assert proposal.work_structure is not None

        descriptions.append(
            proposal.work_structure.description
        )

    # Une forme différente chaque semaine : 30/30, 1 min / 1 min, pyramide.
    assert [
        description.split(" : ")[0]
        for description in descriptions
    ] == [
        "30/30",
        "1 min / 1 min",
        "Pyramide",
    ]


def test_long_run_carries_elevation_target() -> None:
    from dataclasses import replace

    request = replace(
        create_request(),
        target_elevation_gain_m=420.0,
    )

    proposal = DeterministicSessionGenerator().generate_session(
        request=request,
    )

    main = [block for block in proposal.blocks if block.phase == "main"]
    assert main[0].target_elevation_gain_meters == 420
    assert "420 m de D+" in main[0].description


def test_easy_run_takes_its_share_of_the_weekly_elevation() -> None:
    """Préparation trail : le footing se fait sur sentier vallonné."""

    from dataclasses import replace

    request = replace(
        create_request(
            primary_stimulus=TrainingStimulus.AEROBIC_EASY,
            minimum=40,
            maximum=60,
            available=60,
            required_modalities=(),
        ),
        target_elevation_gain_m=150.0,
    )

    proposal = DeterministicSessionGenerator().generate_session(request=request)

    main = [block for block in proposal.blocks if block.phase == "main"]
    assert main[0].target_elevation_gain_meters == 150


def test_elevation_target_is_ignored_for_quality_sessions() -> None:
    from dataclasses import replace

    request = replace(
        create_request(
            primary_stimulus=TrainingStimulus.THRESHOLD,
            minimum=40,
            maximum=60,
            available=60,
            required_modalities=(),
        ),
        target_elevation_gain_m=420.0,
    )

    proposal = DeterministicSessionGenerator().generate_session(
        request=request,
    )

    assert all(
        block.target_elevation_gain_meters is None
        for block in proposal.blocks
    )


def _long_run_proposal(*, phase, week, minutes):
    from dataclasses import replace

    base = create_request(
        minimum=minutes,
        maximum=minutes,
        available=minutes,
    )
    request = replace(
        base,
        phase=phase,
        phase_week_index=week,
        planned_duration_minutes=minutes,
    )
    return DeterministicSessionGenerator().generate_session(request=request)


def _main_description(proposal):
    return next(
        block.description
        for block in proposal.blocks
        if block.phase == "main"
    )


def test_long_run_variant_changes_from_week_to_week() -> None:
    descriptions = {
        _main_description(
            _long_run_proposal(
                phase=TrainingPhase.SPECIFIC,
                week=week,
                minutes=150,
            )
        )
        for week in (1, 2, 3)
    }
    assert len(descriptions) == 3


def test_long_run_fueling_guidance_depends_on_duration() -> None:
    long = _long_run_proposal(phase=TrainingPhase.BASE, week=1, minutes=160)
    medium = _long_run_proposal(phase=TrainingPhase.BASE, week=1, minutes=120)

    assert any("un peu plus à chaque sortie longue" in note for note in long.coach_notes)
    assert any("30–60 g" in note for note in medium.coach_notes)


def test_race_specific_guidance_drops_no_elevation_mention_with_target() -> None:
    from dataclasses import replace

    base = create_request(
        secondary_stimuli=(TrainingStimulus.RACE_SPECIFIC,),
    )
    with_target = replace(base, target_elevation_gain_m=400.0)

    generator = DeterministicSessionGenerator()
    without = generator.generate_session(request=base)
    targeted = generator.generate_session(request=with_target)

    assert any("Aucune distance ni cible" in note for note in without.coach_notes)
    assert not any("Aucune distance ni cible" in note for note in targeted.coach_notes)


def test_easy_run_is_one_block_whatever_its_duration() -> None:
    """Ni échauffement ni retour au calme, pour 45 min comme pour 1 h 15."""

    for minutes in (45, 75):
        proposal = DeterministicSessionGenerator().generate_session(
            request=create_request(
                primary_stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=minutes,
                maximum=minutes,
                required_modalities=(),
            ),
        )
        assert [(b.phase, b.duration_minutes) for b in proposal.blocks] == [
            ("main", minutes)
        ]


def test_easy_run_with_strides_says_so() -> None:
    from dataclasses import replace

    from opencoach.planning.sessions.generators.deterministic import STRIDES_TEXT

    request = create_request(
        primary_stimulus=TrainingStimulus.AEROBIC_EASY,
        minimum=40,
        maximum=60,
        available=60,
        required_modalities=(),
    )
    plain = DeterministicSessionGenerator().generate_session(request=request)
    with_strides = DeterministicSessionGenerator().generate_session(
        request=replace(request, slot=replace(request.slot, strides=True)),
    )

    assert all(STRIDES_TEXT not in block.description for block in plain.blocks)
    assert any(STRIDES_TEXT in block.description for block in with_strides.blocks)
