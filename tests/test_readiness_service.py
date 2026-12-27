from datetime import date, timedelta
from uuid import UUID, uuid4

import pytest

from opencoach.config import (
    load_threshold_settings,
)
from opencoach.database.repositories.wellness import (
    WellnessRepository,
)
from opencoach.models import (
    DailyContext,
    WellnessDay,
)
from opencoach.readiness import (
    ReadinessDataUnavailableError,
    ReadinessService,
)
from opencoach.database.repositories.daily_context import (
    DailyContextRepository,
)


TARGET_DATE = date(
    2026,
    8,
    18,
)


class FakeWellnessRepository(
    WellnessRepository
):
    def __init__(
        self,
        *,
        current: WellnessDay | None,
        history: list[WellnessDay],
    ) -> None:
        self.current = current
        self.history = history

        self.get_by_date_calls = []
        self.list_range_calls = []
        self.get_latest_on_or_before_calls = []

    def save_wellness_day(
        self,
        athlete_profile_id: UUID,
        wellness: WellnessDay,
    ) -> None:
        raise NotImplementedError

    def get_latest(
        self,
        athlete_profile_id: UUID,
    ) -> WellnessDay | None:
        return self.current

    def get_latest_on_or_before(
        self,
        athlete_profile_id: UUID,
        target_date: date,
        *,
        provider: str | None = None,
    ) -> WellnessDay | None:
        self.get_latest_on_or_before_calls.append(
            (
                athlete_profile_id,
                target_date,
                provider,
            )
        )

        candidates = [
            wellness
            for wellness in (
                [
                    self.current
                ]
                + self.history
            )
            if (
                wellness is not None
                and wellness.date
                <= target_date
                and (
                    provider is None
                    or wellness.provider
                    == provider
                )
            )
        ]

        if not candidates:
            return None

        return max(
            candidates,
            key=lambda wellness: wellness.date,
        )

    def get_by_date(
        self,
        athlete_profile_id: UUID,
        wellness_date: date,
        *,
        provider: str | None = None,
    ) -> WellnessDay | None:
        self.get_by_date_calls.append(
            (
                athlete_profile_id,
                wellness_date,
                provider,
            )
        )

        candidates = [
            wellness
            for wellness in ([self.current] + self.history)
            if (
                wellness is not None
                and wellness.date == wellness_date
                and (
                    provider is None
                    or wellness.provider == provider
                )
            )
        ]
        return candidates[0] if candidates else None

    def list_range(
        self,
        athlete_profile_id: UUID,
        start_date: date,
        end_date: date,
        *,
        provider: str | None = None,
    ) -> list[WellnessDay]:
        self.list_range_calls.append(
            (
                athlete_profile_id,
                start_date,
                end_date,
                provider,
            )
        )

        return [
            wellness
            for wellness in ([self.current] + self.history)
            if (
                wellness is not None
                and start_date
                <= wellness.date
                <= end_date
                and (
                    provider is None
                    or wellness.provider
                    == provider
                )
            )
        ]

class FakeDailyContextRepository(
    DailyContextRepository
):
    def __init__(
        self,
        context: DailyContext | None = None,
    ) -> None:
        self.context = context
        self.get_by_date_calls = []

    def save(
        self,
        athlete_profile_id: UUID,
        context: DailyContext,
    ) -> DailyContext:
        self.context = context
        return context

    def get_by_date(
        self,
        athlete_profile_id: UUID,
        context_date: date,
    ) -> DailyContext | None:
        self.get_by_date_calls.append(
            (
                athlete_profile_id,
                context_date,
            )
        )

        if self.context is None:
            return None

        if self.context.date != context_date:
            return None

        return self.context

def create_current_day() -> WellnessDay:
    return WellnessDay(
        provider="intervals",
        date=TARGET_DATE,
        fitness_ctl=40.0,
        fatigue_atl=35.0,
        hrv=50.0,
        resting_hr=46,
        sleep_seconds=27000,
        sleep_score=80.0,
    )


def create_history(
    *,
    days: int = 14,
) -> list[WellnessDay]:
    return [
        WellnessDay(
            provider="intervals",
            date=(
                TARGET_DATE
                - timedelta(
                    days=day,
                )
            ),
            fitness_ctl=40.0,
            fatigue_atl=35.0,
            hrv=50.0,
            resting_hr=46,
            sleep_seconds=27000,
            sleep_score=80.0,
        )
        for day in range(
            1,
            days + 1,
        )
    ]


def create_service(
    repository: WellnessRepository,
    *,
    daily_context_repository: (
        DailyContextRepository | None
    ) = None,
) -> ReadinessService:
    return ReadinessService(
        repository,
        daily_context_repository=(
            daily_context_repository
        ),
        thresholds=load_threshold_settings(),
    )


def test_readiness_service_calculates_assessment() -> None:
    repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    service = create_service(
        repository
    )

    profile_id = uuid4()

    result = service.calculate(
        profile_id,
        TARGET_DATE,
    )

    assert result.date == TARGET_DATE
    assert result.provider == "opencoach"

    assert result.source_date == TARGET_DATE
    assert result.data_age_days == 0
    assert result.data_status == "fresh"

    assert result.baseline.hrv.median == 50.0
    assert result.baseline.hrv.sample_count == 14
    assert result.baseline.hrv.reliable is True

    assert (
        result.comparison.hrv.percent_delta
        == 0.0
    )

    assert result.readiness.score == 95.0
    assert result.readiness.level == "high"


def test_readiness_service_uses_configured_history_window() -> None:
    repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    service = create_service(
        repository
    )

    profile_id = uuid4()

    service.calculate(
        profile_id,
        TARGET_DATE,
    )

    assert repository.list_range_calls[-1] == (
        profile_id,
        date(2026, 8, 4),
        date(2026, 8, 17),
        None,
    )


def test_readiness_service_excludes_current_day_from_baseline() -> None:
    history = create_history()

    history.append(
        WellnessDay(
            provider="intervals",
            date=TARGET_DATE,
            hrv=999.0,
            resting_hr=150,
            sleep_seconds=1000,
            sleep_score=1.0,
        )
    )

    repository = FakeWellnessRepository(
        current=create_current_day(),
        history=history,
    )

    service = create_service(
        repository
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.baseline.hrv.median == 50.0
    assert result.baseline.resting_hr.median == 46.0
    assert result.baseline.sleep_seconds.median == 27000.0
    assert result.baseline.sleep_score.median == 80.0


def test_readiness_service_uses_previous_wellness_when_current_day_is_missing() -> None:
    history = create_history()

    repository = FakeWellnessRepository(
        current=None,
        history=history,
    )

    service = create_service(
        repository
    )

    profile_id = uuid4()

    result = service.calculate(
        profile_id,
        TARGET_DATE,
    )

    assert result.date == TARGET_DATE

    assert result.current.date == (
        TARGET_DATE
        - timedelta(days=1)
    )

    assert result.source_date == (
        TARGET_DATE
        - timedelta(days=1)
    )

    assert result.data_age_days == 1
    assert result.data_status == "stale"

    assert (
        repository
        .get_latest_on_or_before_calls
        == [
            (
                profile_id,
                TARGET_DATE,
                None,
            )
        ]
    )

def test_readiness_service_handles_insufficient_baseline() -> None:
    repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(
            days=3,
        ),
    )

    service = create_service(
        repository
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.baseline.hrv.sample_count == 3
    assert result.baseline.hrv.reliable is False

    hrv_signal = next(
        signal
        for signal in result.readiness.signals
        if signal.metric == "hrv"
    )

    assert hrv_signal.level == "unavailable"


def test_readiness_service_detects_degraded_recovery() -> None:
    current = create_current_day()

    current.hrv = 35.0
    current.resting_hr = 55
    current.sleep_seconds = 4 * 3600
    current.sleep_score = 40.0

    # VFC basse depuis plusieurs nuits : la moyenne des 7 jours l'est aussi.
    history = create_history()
    for day in history[:4]:
        day.hrv = 33.0

    repository = FakeWellnessRepository(
        current=current,
        history=history,
    )

    service = create_service(
        repository
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.readiness.critical_count == 4
    assert result.readiness.score == 0.0
    assert result.readiness.level == "very_low"

    assert (
        "prefer_recovery_or_rest"
        in result.readiness.training_constraints
    )

def test_readiness_service_works_without_daily_context_repository() -> None:
    repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    service = create_service(
        repository
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.context is None
    assert result.readiness.score == 95.0
    assert result.readiness.level == "high"


def test_readiness_service_loads_daily_context() -> None:
    wellness_repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    context = DailyContext(
        date=TARGET_DATE,
        fatigue_subjective=2,
        pain_level=0,
        illness_status="none",
        treatment_impact="none",
        motivation=3,
    )

    context_repository = FakeDailyContextRepository(
        context
    )

    service = create_service(
        wellness_repository,
        daily_context_repository=(
            context_repository
        ),
    )

    profile_id = uuid4()

    result = service.calculate(
        profile_id,
        TARGET_DATE,
    )

    assert result.context == context

    assert (
        context_repository.get_by_date_calls
        == [
            (
                profile_id,
                TARGET_DATE,
            )
        ]
    )

    assert result.readiness.score == 95.0
    assert result.readiness.level == "high"


def test_readiness_service_applies_significant_treatment_context() -> None:
    wellness_repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    context_repository = FakeDailyContextRepository(
        DailyContext(
            date=TARGET_DATE,
            fatigue_subjective=2,
            pain_level=0,
            illness_status="none",
            treatment_impact="significant",
            motivation=2,
        )
    )

    service = create_service(
        wellness_repository,
        daily_context_repository=(
            context_repository
        ),
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.context is not None

    assert (
        result.context.treatment_impact
        == "significant"
    )

    assert result.readiness.score == 50.0
    assert result.readiness.level == "moderate"

    assert result.readiness.critical_count == 1

    assert (
        "avoid_high_intensity"
        in result.readiness.training_constraints
    )

    assert (
        "prefer_recovery_or_rest"
        in result.readiness.training_constraints
    )


def test_readiness_service_applies_multiple_context_signals() -> None:
    wellness_repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    context_repository = FakeDailyContextRepository(
        DailyContext(
            date=TARGET_DATE,
            fatigue_subjective=5,
            pain_level=8,
            illness_status="none",
            treatment_impact="significant",
            motivation=1,
        )
    )

    service = create_service(
        wellness_repository,
        daily_context_repository=(
            context_repository
        ),
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.readiness.critical_count == 3

    assert result.readiness.score == 20.0
    assert result.readiness.level == "very_low"

    assert (
        "reduce_duration"
        in result.readiness.training_constraints
    )

    assert (
        "avoid_pain_aggravation"
        in result.readiness.training_constraints
    )

    assert (
        "prefer_recovery_or_rest"
        in result.readiness.training_constraints
    )

    assert (
        "consider_low_motivation"
        in result.readiness.training_constraints
    )


def test_readiness_service_keeps_physiological_result_when_context_missing() -> None:
    wellness_repository = FakeWellnessRepository(
        current=create_current_day(),
        history=create_history(),
    )

    context_repository = FakeDailyContextRepository(
        None
    )

    service = create_service(
        wellness_repository,
        daily_context_repository=(
            context_repository
        ),
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.context is None

    assert result.readiness.score == 95.0
    assert result.readiness.level == "high"

def test_readiness_service_reports_three_day_old_wellness_as_stale() -> None:
    history = [
        wellness
        for wellness in create_history()
        if wellness.date <= (
            TARGET_DATE
            - timedelta(days=3)
        )
    ]

    repository = FakeWellnessRepository(
        current=None,
        history=history,
    )

    service = create_service(
        repository
    )

    result = service.calculate(
        uuid4(),
        TARGET_DATE,
    )

    assert result.source_date == (
        TARGET_DATE
        - timedelta(days=3)
    )

    assert result.data_age_days == 3
    assert result.data_status == "stale"

def test_readiness_service_raises_when_no_wellness_is_available() -> None:
    repository = FakeWellnessRepository(
        current=None,
        history=[],
    )

    service = create_service(
        repository
    )

    with pytest.raises(
        ReadinessDataUnavailableError,
        match="Aucune donnée Wellness exploitable",
    ):
        service.calculate(
            uuid4(),
            TARGET_DATE,
        )

def test_readiness_service_builds_baseline_before_latest_imported_date() -> None:
    history = create_history()

    repository = FakeWellnessRepository(
        current=None,
        history=history,
    )

    service = create_service(
        repository
    )

    profile_id = uuid4()

    result = service.calculate(
        profile_id,
        TARGET_DATE,
    )

    assert result.source_date == date(
        2026,
        8,
        17,
    )

    assert repository.list_range_calls == [
        (profile_id, date(2026, 8, 17), date(2026, 8, 17), None),
        # Charge de la veille au soir : la journée commence avec elle.
        (profile_id, date(2026, 8, 16), date(2026, 8, 16), None),
        (
            profile_id,
            date(2026, 8, 3),
            date(2026, 8, 16),
            None,
        )
    ]

def test_readiness_can_aggregate_all_provider_data_stored_in_opencoach():
    coros_current = WellnessDay(
        provider="coros",
        date=TARGET_DATE,
        hrv=55.0,
        sleep_seconds=7 * 3600,
    )
    intervals_current = WellnessDay(
        provider="intervals",
        date=TARGET_DATE,
        resting_hr=52,
        sleep_score=78.0,
    )
    history = []
    for offset in range(1, 15):
        day = TARGET_DATE - timedelta(days=offset)
        history.extend([
            WellnessDay(provider="coros", date=day, hrv=50.0, sleep_seconds=7 * 3600),
            WellnessDay(provider="intervals", date=day, resting_hr=46, sleep_score=80.0),
        ])
    repository = FakeWellnessRepository(
        current=coros_current,
        history=[intervals_current, *history],
    )
    # Le mode par défaut doit agréger les imports OpenCoach sans fournisseur imposé.
    service = ReadinessService(
        repository,
        thresholds=load_threshold_settings(),
    )

    result = service.calculate(uuid4(), TARGET_DATE)

    assert result.provider == "opencoach"
    assert result.current.provider == "opencoach"
    assert result.current.hrv == 55.0
    assert result.current.resting_hr == 52
    assert result.current.sleep_seconds == 7 * 3600
    assert result.current.sleep_score == 78.0
    assert result.baseline.hrv.sample_count == 14
    assert result.baseline.resting_hr.sample_count == 14
    assert repository.list_range_calls[0][-1] is None
    assert repository.list_range_calls[1][-1] is None


def test_readiness_marks_conflicting_current_metric_as_unavailable():
    current = create_current_day()
    current.provider = "coros"
    current.hrv = 55.0
    conflicting_import = WellnessDay(
        provider="intervals",
        date=TARGET_DATE,
        hrv=90.0,
    )
    repository = FakeWellnessRepository(
        current=current,
        history=[conflicting_import, *create_history()],
    )
    service = ReadinessService(
        repository,
        thresholds=load_threshold_settings(),
    )

    result = service.calculate(uuid4(), TARGET_DATE)

    assert result.current.provider == "opencoach"
    assert result.current.hrv is None
    assert f"{TARGET_DATE.isoformat()}:hrv" in result.data_conflicts


def test_readiness_does_not_return_a_score_when_all_inputs_are_missing():
    repository = FakeWellnessRepository(
        current=WellnessDay(
            provider="garmin",
            date=TARGET_DATE,
        ),
        history=create_history(),
    )
    service = create_service(repository)

    with pytest.raises(
        ReadinessDataUnavailableError,
        match="aucune mesure exploitable",
    ):
        service.calculate(uuid4(), TARGET_DATE)


def test_readiness_rejects_a_day_without_any_usable_recovery_metric():
    empty_day = WellnessDay(provider="coros", date=TARGET_DATE)
    repository = FakeWellnessRepository(current=empty_day, history=[])
    service = create_service(repository)

    with pytest.raises(
        ReadinessDataUnavailableError,
        match="aucune mesure exploitable",
    ):
        service.calculate(uuid4(), TARGET_DATE)

def test_readiness_uses_previous_night_when_today_only_has_load():
    """La nuit n'est pas encore remontée : mesures de la veille, signalées."""

    repository = FakeWellnessRepository(
        current=WellnessDay(
            provider="coros",
            date=TARGET_DATE,
            fitness_ctl=40.0,
            fatigue_atl=35.0,
        ),
        history=create_history(days=20),
    )
    service = create_service(repository)

    result = service.calculate(uuid4(), TARGET_DATE)

    assert result.source_date == TARGET_DATE - timedelta(days=1)
    assert result.data_status == "stale"
    assert result.current.hrv == 50.0
    assert all(
        signal.level != "unavailable" for signal in result.readiness.signals
    )


def test_one_low_night_in_a_normal_week_is_only_a_warning() -> None:
    """VFC jugée sur 7 jours (Plews, Altini) : une nuit basse ne suffit pas."""

    current = create_current_day()
    current.hrv = 35.0

    repository = FakeWellnessRepository(current=current, history=create_history())
    result = create_service(repository).calculate(uuid4(), TARGET_DATE)

    hrv = next(signal for signal in result.readiness.signals if signal.metric == "hrv")
    assert hrv.level == "warning"
    assert "7 derniers jours" in hrv.reason


def test_low_week_is_seen_even_after_a_good_night() -> None:
    current = create_current_day()
    current.hrv = 50.0
    history = create_history()
    for day in history[:6]:
        day.hrv = 34.0

    repository = FakeWellnessRepository(current=current, history=history)
    result = create_service(repository).calculate(uuid4(), TARGET_DATE)

    hrv = next(signal for signal in result.readiness.signals if signal.metric == "hrv")
    assert hrv.level in {"warning", "critical"}


def test_training_load_is_judged_as_the_day_began_not_after_today_session():
    """Le soir d'une sortie longue, la forme du jour paraît très basse à cause de
    la séance elle-même : la note part de la charge de la veille au soir."""

    after_long_run = WellnessDay(
        provider="intervals",
        date=TARGET_DATE,
        fitness_ctl=40.0,
        fatigue_atl=64.0,
        hrv=50.0,
        resting_hr=46,
        sleep_seconds=27000,
        sleep_score=80.0,
    )
    repository = FakeWellnessRepository(current=after_long_run, history=create_history())
    result = create_service(repository).calculate(uuid4(), TARGET_DATE)

    load = next(signal for signal in result.readiness.signals if signal.metric == "training_load")
    assert load.level == "normal"
    assert load.current_value == 5.0
