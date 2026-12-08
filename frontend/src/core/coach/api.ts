import type {
  CoachToday,
  RecentLoadSignalKind,
  RecentLoadSignalLevel,
} from '../../modules/coach/types'


interface CoachTodayApiResponse {
  date: string

  session_decisions: Array<{
    session: {
      id: string | null

      date: string
      type: string
      sport_type: string

      title: string
      description: string

      duration_minutes: number

      distance_km: number | null
      elevation_gain_m: number | null

      intensity: string
      heart_rate_zone: string | null

      status: 'planned' | 'completed' | 'skipped'
    } | null

    decision: {
      action:
        | 'keep'
        | 'reduce'
        | 'replace'
        | 'rest'

      reason: string

      original_duration_minutes:
        number | null

      recommended_duration_minutes:
        number | null

      duration_factor:
        number | null

      intensity_factor:
        number | null

      original_intensity:
        string | null

      recommended_intensity:
        string | null

      constraints: string[]
    }
  }>

  recovery: {
    date: string
    provider: string
    source_date: string | null
    data_age_days: number | null
    data_status: 'fresh' | 'stale' | 'unavailable'
    windows: Array<{
      days: number
      start_date: string
      end_date: string
      recorded_days: number
      coverage_ratio: number
      metrics: Record<string, {
        current: number | null
        average: number | null
        median: number | null
        sample_count: number
        coverage_days: number
        expected_days: number
      }>
    }>
    time_series: Array<{
      metric: string
      unit: string | null
      current: number
      average: number
      median: number
      minimum: number
      maximum: number
      sample_count: number
      coverage_days: number
      first_measured_at: string
      last_measured_at: string
      statuses: string[]
      source_categories: string[]
    }>
    subjective: {
      date: string
      fatigue: number
      pain: number
      illness_status: string
      treatment_impact: string
      motivation: number
    } | null
  }

  readiness: {
    score: number
    level: string

    warning_count: number
    critical_count: number

    training_constraints: string[]

    signals: Array<{
      metric: string
      level: string
      reason: string

      current_value: number | null
      reference_value: number | null
    }>

    source_date: string
    data_age_days: number
    data_status: 'fresh' | 'stale'
  }

  recent_load: {
    analyzed_days: number

    planned_load_total: number
    actual_load_total: number

    load_delta_total: number
    load_ratio: number | null

    above_plan_days: number
    below_plan_days: number
    on_plan_days: number

    broken_rest_days: number
    respected_rest_days: number

    has_training_history: boolean
  } | null

  recent_load_assessment: {
    has_warning: boolean
    has_critical: boolean
    has_overload: boolean
    has_broken_rest: boolean

    signals: Array<{
      kind: RecentLoadSignalKind
      level: RecentLoadSignalLevel
      reason: string
    }>
  } | null

  weekly_debrief: {
    week_start: string
    week_end: string

    verdict: string
    adaptation_direction: string

    overall_score: number
    adherence_score: number
    duration_score: number
    load_score: number
    key_sessions_score: number | null
    intensity_score: number

    completion_ratio: number
    duration_ratio: number
    load_ratio: number

    headline: string
    analysis: string

    strengths: string[]
    warnings: string[]

    planned_sessions: number
    completed_sessions: number
    skipped_sessions: number
    supplementary_sessions: number

    planned_duration_minutes: number
    actual_duration_minutes: number

    planned_load: number
    actual_load: number
  } | null

  weekly_plan: {
    week_start: string
    week_end: string

    phase:
      | 'foundation'
      | 'base'
      | 'build'
      | 'specific'
      | 'taper'
      | 'recovery'
      | 'return_to_training'

    week_type:
      | 'loading'
      | 'recovery'
      | 'taper'
      | 'return_to_training'
      | 'suspended'
      | null

    phase_week_index: number
  } | null

  weekly_assessment: {
    status:
      | 'aligned'
      | 'under_target'
      | 'over_target'
      | 'unknown'

    target_load: number | null
    actual_load_to_date: number
    remaining_planned_load: number
    projected_week_load: number

    projected_gap: number | null
    projected_gap_percent: number | null

    remaining_days: number
    remaining_sessions_count: number

    adaptation_opportunity: boolean
    adaptation_direction:
      | 'increase'
      | 'reduce'
      | null

    history_window_days: number
    history_confidence: number

    history_confidence_level:
      | 'low'
      | 'moderate'
      | 'good'
      | 'high'

    headline: string
    analysis: string
    instruction: string
  }

  data_warning: string | null

  briefing?: string[]
}


export class CoachTodayUnavailableError
  extends Error {
  constructor(
    message = (
      'Les données nécessaires au coach '
      + 'ne sont pas disponibles.'
    ),
  ) {
    super(message)

    this.name =
      'CoachTodayUnavailableError'
  }
}


export async function fetchCoachToday():
Promise<CoachToday> {
  const response = await fetch(
    '/api/coach/today',
    {
      headers: {
        Accept: 'application/json',
      },
    },
  )

  if (response.status === 404) {
    const detail =
      await readErrorDetail(
        response,
      )

    throw new CoachTodayUnavailableError(
      detail
      ?? (
        'Les données nécessaires au coach '
        + 'ne sont pas disponibles.'
      ),
    )
  }

  if (!response.ok) {
    const detail =
      await readErrorDetail(
        response,
      )

    throw new Error(
      detail
      ?? (
        'Impossible de charger '
        + 'la recommandation du coach.'
      ),
    )
  }

  const data = (
    await response.json()
  ) as CoachTodayApiResponse

  return {
    date:
      data.date,

    sessionDecisions:
      data.session_decisions.map(
        (item) => ({
          session:
            item.session
              ? {
                  id:
                    item.session.id
                    ?? undefined,

                  date:
                    item.session.date,

                  type:
                    item.session.type,

                  sportType:
                    item.session.sport_type,

                  title:
                    item.session.title,

                  description:
                    item.session.description,

                  durationMinutes:
                    item.session.duration_minutes,

                  distanceKm:
                    item.session.distance_km
                    ?? undefined,

                  elevationGainM:
                    item.session.elevation_gain_m
                    ?? undefined,

                  intensity:
                    item.session.intensity,

                  heartRateZone:
                    item.session.heart_rate_zone
                    ?? undefined,

                  status:
                    item.session.status,
                }
              : null,

          decision: {
            action:
              item.decision.action,

            reason:
              item.decision.reason,

            originalDurationMinutes:
              item.decision
                .original_duration_minutes
              ?? undefined,

            recommendedDurationMinutes:
              item.decision
                .recommended_duration_minutes
              ?? undefined,

            durationFactor:
              item.decision.duration_factor
              ?? undefined,

            intensityFactor:
              item.decision.intensity_factor
              ?? undefined,

            originalIntensity:
              item.decision.original_intensity
              ?? undefined,

            recommendedIntensity:
              item.decision
                .recommended_intensity
              ?? undefined,

            constraints:
              item.decision.constraints,
          },
        }),
      ),

    recovery: {
      date: data.recovery.date,
      provider: data.recovery.provider,
      sourceDate: data.recovery.source_date,
      dataAgeDays: data.recovery.data_age_days,
      dataStatus: data.recovery.data_status,
      windows: data.recovery.windows.map((window) => ({
        days: window.days,
        startDate: window.start_date,
        endDate: window.end_date,
        recordedDays: window.recorded_days,
        coverageRatio: window.coverage_ratio,
        metrics: Object.fromEntries(
          Object.entries(window.metrics).map(([name, metric]) => [
            name,
            {
              current: metric.current,
              average: metric.average,
              median: metric.median,
              sampleCount: metric.sample_count,
              coverageDays: metric.coverage_days,
              expectedDays: metric.expected_days,
            },
          ]),
        ),
      })),
      timeSeries: data.recovery.time_series.map((metric) => ({
        metric: metric.metric,
        unit: metric.unit,
        current: metric.current,
        average: metric.average,
        median: metric.median,
        minimum: metric.minimum,
        maximum: metric.maximum,
        sampleCount: metric.sample_count,
        coverageDays: metric.coverage_days,
        firstMeasuredAt: metric.first_measured_at,
        lastMeasuredAt: metric.last_measured_at,
        statuses: metric.statuses,
        sourceCategories: metric.source_categories,
      })),
      subjective: data.recovery.subjective
        ? {
            date: data.recovery.subjective.date,
            fatigue: data.recovery.subjective.fatigue,
            pain: data.recovery.subjective.pain,
            illnessStatus: data.recovery.subjective.illness_status,
            treatmentImpact: data.recovery.subjective.treatment_impact,
            motivation: data.recovery.subjective.motivation,
          }
        : null,
    },

    readiness: {
      score:
        data.readiness.score,

      level:
        data.readiness.level,

      warningCount:
        data.readiness.warning_count,

      criticalCount:
        data.readiness.critical_count,

      trainingConstraints:
        data.readiness
          .training_constraints,

      signals:
        data.readiness.signals.map(
          (signal) => ({
            metric:
              signal.metric,

            level:
              signal.level,

            reason:
              signal.reason,

            currentValue:
              signal.current_value
              ?? undefined,

            referenceValue:
              signal.reference_value
              ?? undefined,
          }),
        ),

      sourceDate:
        data.readiness.source_date,

      dataAgeDays:
        data.readiness.data_age_days,

      dataStatus:
        data.readiness.data_status,
    },

    recentLoad:
      data.recent_load
        ? {
            analyzedDays:
              data.recent_load
                .analyzed_days,

            plannedLoadTotal:
              data.recent_load
                .planned_load_total,

            actualLoadTotal:
              data.recent_load
                .actual_load_total,

            loadDeltaTotal:
              data.recent_load
                .load_delta_total,

            loadRatio:
              data.recent_load
                .load_ratio
              ?? undefined,

            abovePlanDays:
              data.recent_load
                .above_plan_days,

            belowPlanDays:
              data.recent_load
                .below_plan_days,

            onPlanDays:
              data.recent_load
                .on_plan_days,

            brokenRestDays:
              data.recent_load
                .broken_rest_days,

            respectedRestDays:
              data.recent_load
                .respected_rest_days,

            hasTrainingHistory:
              data.recent_load
                .has_training_history,
          }
        : null,

    recentLoadAssessment:
      data.recent_load_assessment
        ? {
            hasWarning:
              data.recent_load_assessment
                .has_warning,

            hasCritical:
              data.recent_load_assessment
                .has_critical,

            hasOverload:
              data.recent_load_assessment
                .has_overload,

            hasBrokenRest:
              data.recent_load_assessment
                .has_broken_rest,

            signals:
              data.recent_load_assessment
                .signals
                .map(
                  (signal) => ({
                    kind:
                      signal.kind,

                    level:
                      signal.level,

                    reason:
                      signal.reason,
                  }),
                ),
          }
        : null,

    weeklyDebrief:
      data.weekly_debrief
        ? {
            weekStart:
              data.weekly_debrief.week_start,

            weekEnd:
              data.weekly_debrief.week_end,

            verdict:
              data.weekly_debrief.verdict,

            adaptationDirection:
              data.weekly_debrief
                .adaptation_direction,

            overallScore:
              data.weekly_debrief
                .overall_score,

            adherenceScore:
              data.weekly_debrief
                .adherence_score,

            durationScore:
              data.weekly_debrief
                .duration_score,

            loadScore:
              data.weekly_debrief
                .load_score,

            keySessionsScore:
              data.weekly_debrief
                .key_sessions_score
              ?? undefined,

            intensityScore:
              data.weekly_debrief
                .intensity_score,

            completionRatio:
              data.weekly_debrief
                .completion_ratio,

            durationRatio:
              data.weekly_debrief
                .duration_ratio,

            loadRatio:
              data.weekly_debrief
                .load_ratio,

            headline:
              data.weekly_debrief.headline,

            analysis:
              data.weekly_debrief.analysis,

            strengths:
              data.weekly_debrief.strengths,

            warnings:
              data.weekly_debrief.warnings,

            plannedSessions:
              data.weekly_debrief
                .planned_sessions,

            completedSessions:
              data.weekly_debrief
                .completed_sessions,

            skippedSessions:
              data.weekly_debrief
                .skipped_sessions,

            supplementarySessions:
              data.weekly_debrief
                .supplementary_sessions,

            plannedDurationMinutes:
              data.weekly_debrief
                .planned_duration_minutes,

            actualDurationMinutes:
              data.weekly_debrief
                .actual_duration_minutes,

            plannedLoad:
              data.weekly_debrief.planned_load,

            actualLoad:
              data.weekly_debrief.actual_load,
          }
        : null,

    weeklyPlan:
      data.weekly_plan
        ? {
            weekStart:
              data.weekly_plan.week_start,

            weekEnd:
              data.weekly_plan.week_end,

            phase:
              data.weekly_plan.phase,

            weekType:
              data.weekly_plan.week_type
              ?? undefined,

            phaseWeekIndex:
              data.weekly_plan
                .phase_week_index,
          }
        : null,

    weeklyAssessment: {
      status:
        data.weekly_assessment.status,

      targetLoad:
        data.weekly_assessment.target_load
        ?? undefined,

      actualLoadToDate:
        data.weekly_assessment
          .actual_load_to_date,

      remainingPlannedLoad:
        data.weekly_assessment
          .remaining_planned_load,

      projectedWeekLoad:
        data.weekly_assessment
          .projected_week_load,

      projectedGap:
        data.weekly_assessment
          .projected_gap
        ?? undefined,

      projectedGapPercent:
        data.weekly_assessment
          .projected_gap_percent
        ?? undefined,

      remainingDays:
        data.weekly_assessment
          .remaining_days,

      remainingSessionsCount:
        data.weekly_assessment
          .remaining_sessions_count,

      adaptationOpportunity:
        data.weekly_assessment
          .adaptation_opportunity,

      adaptationDirection:
        data.weekly_assessment
          .adaptation_direction
        ?? undefined,

      historyWindowDays:
        data.weekly_assessment
          .history_window_days,

      historyConfidence:
        data.weekly_assessment
          .history_confidence,

      historyConfidenceLevel:
        data.weekly_assessment
          .history_confidence_level,

      headline:
        data.weekly_assessment.headline,

      analysis:
        data.weekly_assessment.analysis,

      instruction:
        data.weekly_assessment.instruction,
    },

    dataWarning:
      data.data_warning
      ?? undefined,

    briefing:
      data.briefing ?? [],
  }
}


async function readErrorDetail(
  response: Response,
): Promise<string | null> {
  try {
    const payload =
      (await response.json()) as {
        detail?: unknown
      }

    if (
      typeof payload.detail
      === 'string'
    ) {
      return payload.detail
    }

    return null
  } catch {
    return null
  }
}