import {
  Brain,
  Clock,
  Info,
  CalendarDays,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  useCoachToday,
} from './useCoachToday'

import {
  TrainingDetails,
} from '../training/TrainingDetails'

import {
  useTrainingSessions,
} from '../training/trainingStore'

import {
  WeeklyDebriefCard,
} from './CoachPage/WeeklyDebriefCard'

import {
  CockpitDecisionPill,
  RailMetric,
  TrajectoryMetric,
  CockpitTrajectory,
  DecisionFactor,
  CockpitDetail,
  WeeklyStatusPill,
  PageContainer,
  SessionStatusBadge,
} from './CoachPage/parts'

import {
  readinessStateLabel,
  resolveReadinessTone,
  buildDailyDecisionHeadline,
  humanizeTrainingPhaseV2,
  humanizeReadinessMetric,
  readinessSummary,
  humanizeSessionType,
  humanizeIntensity,
  humanizeSessionDecision,
  percentageOfTarget,
  formatNumber,
  formatSigned,
  formatConfidence,
  formatTodayShort,
} from './CoachPage/utils'


export function CoachPage() {
  const {
    sessions: trainingSessions,
    validateSession,
  } = useTrainingSessions()

  const [
    selectedSessionId,
    setSelectedSessionId,
  ] = useState<string | null>(
    null,
  )

  const selectedTrainingSession =
    selectedSessionId
      ? (
          trainingSessions.find(
            item =>
              item.id
              === selectedSessionId,
          )
          ?? null
        )
      : null

  const {
    coach,
    loading,
    unavailable,
    error,
  } = useCoachToday()

  if (loading) {
    return (
      <PageContainer>
        <div className="flex min-h-[420px] items-center justify-center">
          <div className="flex items-center gap-2 text-[13px] text-[var(--oc-muted)]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500/20 border-t-emerald-500" />
            Analyse de ta situation…
          </div>
        </div>
      </PageContainer>
    )
  }

  if (error || unavailable || !coach) {
    return (
      <PageContainer>
        <div className="flex min-h-[420px] items-center justify-center">
          <div className="max-w-md text-center">
            <Brain className="mx-auto h-6 w-6 text-[var(--oc-muted-soft)]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--oc-text)] dark:text-white">
              Analyse indisponible
            </h2>
            <p className="mt-1 text-[10.5px] leading-5 text-[var(--oc-muted)]">
              {error ?? 'OpenCoach prépare encore ton analyse.'}
            </p>
          </div>
        </div>
      </PageContainer>
    )
  }

  const {
    readiness,
    recentLoad,
    recentLoadAssessment,
    sessionDecisions,
    weeklyAssessment,
    weeklyPlan,
    weeklyDebrief,
    dataWarning,
  } = coach

  const todayItem =
    sessionDecisions.find(
      item => (
        item.session?.date
        === coach.date
      ),
    )

  const session = todayItem?.session ?? null

  const attentionSignals = [
    ...readiness.signals.filter(signal => signal.level !== 'normal'),
    ...(recentLoadAssessment?.signals ?? []),
  ]

  const tone = resolveReadinessTone(
    readiness.score,
    readiness.criticalCount,
    readiness.warningCount,
  )

  const actualPercent =
    weeklyAssessment.targetLoad
      ? percentageOfTarget(
          weeklyAssessment.actualLoadToDate,
          weeklyAssessment.targetLoad,
        )
      : 0

  const projectedPercent =
    weeklyAssessment.targetLoad
      ? percentageOfTarget(
          weeklyAssessment.projectedWeekLoad,
          weeklyAssessment.targetLoad,
        )
      : 0

  return (
    <PageContainer>
      <header className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="oc-page-eyebrow">
            OpenCoach
          </p>

          <h1 className="oc-page-title">
            Coach
          </h1>

          <p className="oc-page-description">
            Ton briefing d'entraînement du jour.
          </p>
        </div>

        <div
          className="
            hidden
            items-center
            gap-3
            px-1
            py-2
            lg:flex
          "
        >
          <div
            className="
              flex
              h-11
              w-11
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-emerald-50
              text-emerald-600
              dark:bg-emerald-500/10
              dark:text-emerald-400
            "
          >
            <CalendarDays
              className="h-5 w-5"
            />
          </div>

          <div
            className="
              h-8
              w-px
              shrink-0
              bg-[var(--oc-border-strong)]
              dark:bg-[var(--oc-surface)]/[0.10]
            "
          />

          <div
            className="
              min-w-0
              pr-1
              text-left
            "
          >
            <p
              className="
                text-[11px]
                font-medium
                leading-none
                text-[var(--oc-muted)]
                dark:text-[var(--oc-muted)]
              "
            >
              Aujourd’hui
            </p>

            <p
              className="
                mt-1.5
                whitespace-nowrap
                text-[15px]
                font-semibold
                leading-none
                tracking-[-0.015em]
                text-[var(--oc-text)]
                dark:text-[var(--oc-text-secondary)]
              "
            >
              {formatTodayShort()}
            </p>
          </div>
        </div>
      </header>

      {dataWarning && (
        <div className="mb-3 flex items-center gap-2 rounded-[10px] border border-amber-500/15 bg-amber-50/70 px-3 py-2 text-[9px] text-amber-700 dark:bg-amber-500/[0.05] dark:text-amber-400">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {dataWarning}
        </div>
      )}

      <div className="overflow-hidden rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:border-[var(--oc-border)] ">

        {/* ==================================================
            HERO / DECISION
            ================================================== */}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_270px]">

          <section className="relative min-w-0 p-5 sm:p-6 lg:p-7">

            <div className="pointer-events-none absolute -left-24 -top-32 h-72 w-72 rounded-full bg-emerald-500/[0.045] blur-3xl" />

            <div className="relative">
              <div className="flex items-center gap-2">
                <span
                  className={[
                    'h-2 w-2 rounded-full',
                    tone === 'critical'
                      ? 'bg-red-500'
                      : tone === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500',
                  ].join(' ')}
                />

                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
                  Recommandation du jour
                </span>
              </div>

              <h2 className="mt-4 max-w-[720px] text-[27px] font-bold leading-[1.1] tracking-[-0.045em] text-[var(--oc-text)] dark:text-white sm:text-[30px]">
                {buildDailyDecisionHeadline(
                  readiness.score,
                  readiness.criticalCount,
                  readiness.warningCount,
                  recentLoadAssessment?.hasCritical ?? false,
                  recentLoadAssessment?.hasOverload ?? false,
                )}
              </h2>

              <p className="mt-3 max-w-[680px] text-[14px] leading-[1.7] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
                {readinessSummary(
                  readiness.score,
                  attentionSignals.length,
                )}
              </p>

              {session ? (
                <div
                  className="
                    oc-today-focus-card
                    mt-6
                    overflow-hidden
                    rounded-[13px]
                    border
                    border-[var(--oc-border)]
                    bg-[var(--oc-surface-muted)]
                    shadow-[0_12px_35px_rgba(4,12,8,0.10)]
                  "
                >
                  <div
                    className="
                      relative
                      overflow-hidden
                      px-4
                      py-4
                      sm:px-5
                    "
                  >
                    <div
                      className="
                        pointer-events-none
                        absolute
                        -right-20
                        -top-24
                        h-44
                        w-44
                        rounded-full
                        bg-emerald-500/[0.08]
                        blur-3xl
                      "
                    />

                    <div
                      className="
                        relative
                        flex
                        flex-col
                        gap-4
                        sm:flex-row
                        sm:items-end
                        sm:justify-between
                      "
                    >
                      <div className="min-w-0">
                        <div
                          className="
                            flex
                            flex-wrap
                            items-center
                            gap-2
                          "
                        >
                          <span
                            className="
                              text-[10px]
                              font-bold
                              uppercase
                              tracking-[0.11em]
                              text-emerald-400
                            "
                          >
                            Séance du jour
                          </span>

                          <SessionStatusBadge
                            status={session.status}
                          />

                          {todayItem && (
                            <CockpitDecisionPill
                              action={
                                todayItem
                                  .decision
                                  .action
                              }
                            />
                          )}
                        </div>

                        <h3
                          className="
                            mt-2
                            text-[19px]
                            font-bold
                            tracking-[-0.025em]
                            oc-today-focus-title
                            text-white
                          "
                        >
                          {session.title}
                        </h3>

                        <div
                          className="
                            mt-2.5
                            flex
                            flex-wrap
                            items-center
                            gap-x-4
                            gap-y-2
                            text-[12px]
                            font-medium
                            oc-today-focus-muted
                            text-white/55
                          "
                        >
                          <span
                            className="
                              flex
                              items-center
                              gap-1.5
                            "
                          >
                            <Clock
                              className="
                                h-3.5
                                w-3.5
                                text-emerald-400
                              "
                            />

                            {
                              session
                                .durationMinutes
                            } min
                          </span>

                          <span>
                            {
                              humanizeIntensity(
                                session.intensity,
                              )
                            }
                          </span>

                          {
                            session
                              .heartRateZone
                            && (
                              <span>
                                {
                                  session
                                    .heartRateZone
                                }
                              </span>
                            )
                          }

                          <span>
                            {
                              humanizeSessionType(
                                session.type,
                              )
                            }
                          </span>
                        </div>
                      </div>


                      <button
                        type="button"
                        disabled={!session.id}
                        onClick={() => {
                          if (!session.id) {
                            return
                          }

                          setSelectedSessionId(
                            session.id,
                          )
                        }}
                        className="
                          inline-flex
                          h-8
                          shrink-0
                          items-center
                          justify-center
                          rounded-[8px]
                          border
                          border-emerald-400/25
                          bg-emerald-400/[0.09]
                          px-3
                          text-[10px]
                          font-semibold
                          text-emerald-300
                          transition
                          hover:border-emerald-400/40
                          hover:bg-emerald-400/[0.14]
                          hover:text-emerald-200
                          disabled:cursor-not-allowed
                          disabled:opacity-40
                        "
                      >
                        Voir la séance

                        <span
                          className="
                            ml-1.5
                            text-emerald-400
                          "
                        >
                          →
                        </span>
                      </button>
                    </div>


                    {todayItem && (
                      <div
                        className="
                          relative
                          mt-4
                          border-t
                          border-[var(--oc-border)]
                          pt-3
                        "
                      >
                        <p
                          className="
                            max-w-[680px]
                            text-[12px]
                            leading-[1.65]
                            oc-today-focus-muted
                            text-white/45
                          "
                        >
                          {
                            humanizeSessionDecision(
                              todayItem
                                .decision
                                .action,
                              todayItem
                                .decision
                                .reason,
                            )
                          }
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-6 border-t border-[var(--oc-border)] pt-4 dark:border-[var(--oc-border)]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-600 dark:text-emerald-400">
                    Aujourd'hui
                  </p>

                  <p className="mt-1.5 text-[15px] font-semibold text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]">
                    Journée de récupération
                  </p>

                  <p className="mt-1 text-[9.5px] text-[var(--oc-muted)]">
                    Aucune séance prévue. La récupération fait partie du plan.
                  </p>
                </div>
              )}
            </div>
          </section>


          {/* ================================================
              RIGHT RAIL
              ================================================ */}

          <aside className="border-t border-[var(--oc-border)] bg-[var(--oc-surface-muted)] p-5 dark:border-[var(--oc-border)] dark:bg-[var(--oc-surface)]/[0.018] lg:border-l lg:border-t-0">

            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
              État du jour
            </p>

            <div className="mt-5 flex items-end gap-2">
              <span className="text-[54px] font-bold leading-none tracking-[-0.07em] text-[var(--oc-text)] dark:text-white">
                {Math.round(readiness.score)}
              </span>

              <span className="mb-1 text-[11px] font-semibold text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]">
                /100
              </span>
            </div>

            <p
              className={[
                'mt-2 text-[12px] font-bold uppercase tracking-[0.08em]',
                tone === 'critical'
                  ? 'text-red-500'
                  : tone === 'warning'
                    ? 'text-amber-500'
                    : 'text-emerald-600 dark:text-emerald-400',
              ].join(' ')}
            >
              {readinessStateLabel(
                readiness.score,
                readiness.criticalCount,
                readiness.warningCount,
              )}
            </p>

            <div className="mt-5 space-y-3">
              <RailMetric
                label="Récupération"
                value={
                  readiness.criticalCount > 0
                    ? 'Faible'
                    : readiness.warningCount > 0
                      ? 'À surveiller'
                      : 'Bonne'
                }
                tone={
                  readiness.criticalCount > 0
                    ? 'critical'
                    : readiness.warningCount > 0
                      ? 'warning'
                      : 'good'
                }
              />

              <RailMetric
                label="Charge"
                value={
                  recentLoadAssessment?.hasCritical
                    ? 'Critique'
                    : recentLoadAssessment?.hasOverload
                      ? 'Élevée'
                      : 'Maîtrisée'
                }
                tone={
                  recentLoadAssessment?.hasCritical
                    ? 'critical'
                    : recentLoadAssessment?.hasOverload
                      ? 'warning'
                      : 'good'
                }
              />

              <RailMetric
                label="Alertes"
                value={
                  attentionSignals.length === 0
                    ? 'Aucune'
                    : String(attentionSignals.length)
                }
                tone={
                  attentionSignals.length === 0
                    ? 'good'
                    : 'warning'
                }
              />
            </div>

            <div className="mt-5 border-t border-[var(--oc-border)] pt-3 dark:border-[var(--oc-border)]">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-[8.5px] font-medium text-[var(--oc-muted)]">
                  Données disponibles
                </span>
              </div>
            </div>
          </aside>
        </div>


        {weeklyDebrief && (
          <WeeklyDebriefCard
            debrief={weeklyDebrief}
          />
        )}


        {/* ==================================================
            WEEK TRAJECTORY
            ================================================== */}

        <section className="border-t border-[var(--oc-border)] px-5 py-5 dark:border-[var(--oc-border)] sm:px-6 lg:px-7">

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
                Cette semaine
              </p>

              <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]">
                Trajectoire d'entraînement
              </h3>
            </div>

            <WeeklyStatusPill status={weeklyAssessment.status} />
          </div>

          <div className="mt-5 grid grid-cols-3 gap-5">
            <TrajectoryMetric
              value={formatNumber(weeklyAssessment.actualLoadToDate)}
              label="réalisé"
            />

            <TrajectoryMetric
              value={
                weeklyAssessment.targetLoad
                  ? formatNumber(weeklyAssessment.targetLoad)
                  : '—'
              }
              label="cible"
            />

            <TrajectoryMetric
              value={formatNumber(weeklyAssessment.projectedWeekLoad)}
              label="projeté"
              align="right"
            />
          </div>

          <CockpitTrajectory
            actual={actualPercent}
            projected={projectedPercent}
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[8.5px] font-medium text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
            <span>
              {weeklyPlan
                ? `${humanizeTrainingPhaseV2(weeklyPlan.phase)} · semaine ${weeklyPlan.phaseWeekIndex}`
                : 'Plan en cours'}
            </span>

            <span>
              {weeklyAssessment.remainingSessionsCount} séance
              {weeklyAssessment.remainingSessionsCount > 1 ? 's' : ''} restante
              {weeklyAssessment.remainingSessionsCount > 1 ? 's' : ''}
            </span>
          </div>
        </section>


        {/* ==================================================
            DECISION FACTORS
            ================================================== */}

        <section className="border-t border-[var(--oc-border)] px-5 py-5 dark:border-[var(--oc-border)] sm:px-6 lg:px-7">

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
                Analyse
              </p>

              <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]">
                Pourquoi cette décision ?
              </h3>
            </div>

            <Brain className="h-4 w-4 text-emerald-500" />
          </div>

          <div className="mt-4 grid gap-x-8 gap-y-1 md:grid-cols-2">
            {readiness.signals.length > 0 ? (
              readiness.signals.slice(0, 4).map((signal, index) => (
                <DecisionFactor
                  key={`${signal.metric}-${index}`}
                  label={humanizeReadinessMetric(signal.metric)}
                  detail={signal.reason}
                  level={signal.level}
                />
              ))
            ) : (
              <>
                <DecisionFactor
                  label="Récupération"
                  detail="Aucun signal défavorable détecté"
                  level="normal"
                />

                <DecisionFactor
                  label="Charge récente"
                  detail={
                    recentLoad
                      ? `${formatNumber(recentLoad.actualLoadTotal)} sur les 7 derniers jours`
                      : 'Charge compatible avec le programme'
                  }
                  level={
                    recentLoadAssessment?.hasOverload
                      ? 'warning'
                      : 'normal'
                  }
                />
              </>
            )}

            {(recentLoadAssessment?.signals ?? []).slice(0, 2).map(
              (signal, index) => (
                <DecisionFactor
                  key={`load-${index}`}
                  label="Charge"
                  detail={signal.reason}
                  level={signal.level}
                />
              ),
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--oc-border)] pt-3 dark:border-[var(--oc-border)]">
            <p className="max-w-2xl text-[11px] leading-5 text-[var(--oc-muted)] dark:text-[var(--oc-muted)]">
              {weeklyAssessment.instruction}
            </p>

            <details className="group relative">
              <summary className="cursor-pointer list-none text-[8.5px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 [&::-webkit-details-marker]:hidden">
                Détails de l'analyse
              </summary>

              <div className="mt-3 grid min-w-[260px] gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <CockpitDetail
                  label="Charge restante"
                  value={formatNumber(weeklyAssessment.remainingPlannedLoad)}
                />

                <CockpitDetail
                  label="Écart projeté"
                  value={
                    weeklyAssessment.projectedGapPercent !== undefined
                      ? `${formatSigned(weeklyAssessment.projectedGapPercent)} %`
                      : '—'
                  }
                />

                <CockpitDetail
                  label="Historique"
                  value={`${weeklyAssessment.historyWindowDays} jours`}
                />

                <CockpitDetail
                  label="Confiance"
                  value={formatConfidence(weeklyAssessment.historyConfidenceLevel)}
                />
              </div>
            </details>
          </div>
        </section>
      </div>

      <SidePanel
        open={
          Boolean(
            selectedTrainingSession,
          )
        }
        eyebrow="Coach"
        title={
          selectedTrainingSession?.title
          ?? 'Détail de la séance'
        }
        onClose={() => {
          setSelectedSessionId(
            null,
          )
        }}
      >
        {selectedTrainingSession && (
          <TrainingDetails
            session={
              selectedTrainingSession
            }
            onValidateSession={async (
              activityId,
              shoeId,
            ) => {
              return validateSession(
                selectedTrainingSession.id,
                activityId,
                shoeId,
              )
            }}
          />
        )}
      </SidePanel>

    </PageContainer>
  )
}


/* ============================================================
   COACH COCKPIT V3 UI
   ============================================================ */


export function PageHeader() {
  return (
    <header className="mb-4">
      <p
        className="
          text-[10px]
          font-bold
          uppercase
          tracking-[0.13em]
          text-emerald-600
          dark:text-emerald-400
        "
      >
        Analyse
      </p>

      <h1
        className="
          mt-1
          text-[24px]
          font-bold
          tracking-[-0.035em]
          text-[var(--oc-text)]
          dark:text-white
        "
      >
        Coach
      </h1>

      <p
        className="
          mt-1
          max-w-2xl
          text-[11.5px]
          text-[var(--oc-muted)]
          dark:text-[var(--oc-muted)]
        "
      >
        Décision quotidienne basée sur ta
        récupération, ta charge et ton plan.
      </p>
    </header>
  )
}
