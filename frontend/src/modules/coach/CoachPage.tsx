/**
 * Page Coach (OpenCoach Allure) : le raisonnement du coach, lu de haut en
 * bas — la décision du jour et sa séance, l'état du jour, pourquoi cette
 * décision, la semaine en cours, puis le bilan de la semaine passée.
 */

import {
  CardWatermark,
} from '../../components/ui/CardWatermark'

import {
  ArrowRight,
  Brain,
  Info,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  LoadingBar,
} from '../../components/feedback/OpenCoachLoadingScreen'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  TrainingDetails,
} from '../training/TrainingDetails'

import {
  useTrainingSessions,
} from '../training/trainingStore'

import {
  ZoneBar,
} from '../today/parts'

import {
  useCoachToday,
} from './useCoachToday'

import type {
  CoachWeeklyDebrief,
} from './types'

import {
  Card,
  Figure,
  Indicator,
  PageContainer,
  Pill,
  ReasonRow,
  ScoreRing,
  WeekTrajectory,
} from './CoachPage/parts'

import {
  decisionPill,
  sessionStatusPill,
  signalTone,
  weeklyStatusPill,
  type Tone,
} from './CoachPage/presentation'

import {
  buildDailyDecisionHeadline,
  formatConfidence,
  formatDebriefPeriod,
  formatNumber,
  formatSigned,
  humanizeIntensity,
  humanizeReadinessMetric,
  humanizeSessionDecision,
  humanizeSessionType,
  humanizeTrainingPhaseV2,
  percentageOfTarget,
  readinessStateLabel,
  readinessSummary,
  resolveReadinessTone,
} from './CoachPage/utils'


function formatToday(): string {
  const label = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  return label.charAt(0).toUpperCase() + label.slice(1)
}


export function CoachPage() {
  const {
    sessions: trainingSessions,
    validateSession,
  } = useTrainingSessions()

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)

  const selectedTrainingSession = selectedSessionId
    ? trainingSessions.find((item) => item.id === selectedSessionId) ?? null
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
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 text-[14px] text-[var(--oc-muted)]">
          <LoadingBar />
          Analyse de ta situation…
        </div>
      </PageContainer>
    )
  }

  if (error || unavailable || !coach) {
    return (
      <PageContainer>
        <div className="flex min-h-[420px] items-center justify-center">
          <div className="max-w-md text-center">
            <Brain className="mx-auto h-6 w-6 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            <h2 className="mt-3 text-[17px] font-bold text-[var(--oc-text)]">
              Analyse indisponible
            </h2>
            <p className="mt-1 text-[14px] text-[var(--oc-muted)]">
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

  const todayItem = sessionDecisions.find((item) => item.session?.date === coach.date)
  const session = todayItem?.session ?? null
  const trainingSession = session?.id
    ? trainingSessions.find((item) => item.id === session.id) ?? null
    : null
  // Autres séances du jour (renforcement, double séance…), sous la principale.
  const otherSessionsToday = trainingSessions.filter(
    (item) => item.date === coach.date && item.id !== session?.id && item.type !== 'rest',
  )
  const otherSessionsList = otherSessionsToday.length > 0 ? (

                  <div className="mt-5 border-t border-[var(--oc-border)] pt-4">
                    <p className="text-[13px] font-medium text-[var(--oc-muted)]">
                      Aussi aujourd'hui
                    </p>
                    <ul className="mt-2 space-y-2">
                      {otherSessionsToday.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedSessionId(item.id)}
                            className="flex w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-3.5 py-3 text-left transition-colors hover:bg-[var(--oc-surface-hover)]"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</span>
                              <span className="block text-[13px] text-[var(--oc-muted)]">
                                {[`${item.durationMinutes} min`, humanizeSessionType(item.type)].join(' · ')}
                              </span>
                            </span>
                            <Pill tone={sessionStatusPill(item.status).tone}>{sessionStatusPill(item.status).label}</Pill>
                            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
  ) : null

  const attentionSignals = [
    ...readiness.signals.filter((signal) => signal.level !== 'normal'),
    ...(recentLoadAssessment?.signals ?? []),
  ]

  const tone: Tone = resolveReadinessTone(
    readiness.score,
    readiness.criticalCount,
    readiness.warningCount,
  )

  const recoveryTone: Tone = readiness.criticalCount > 0
    ? 'critical'
    : readiness.warningCount > 0 ? 'warning' : 'good'

  const loadTone: Tone = recentLoadAssessment?.hasCritical
    ? 'critical'
    : recentLoadAssessment?.hasOverload ? 'warning' : 'good'

  const reasons = [
    ...(readiness.signals.length > 0
      ? readiness.signals.slice(0, 6).map((signal) => ({
          label: humanizeReadinessMetric(signal.metric),
          detail: signal.reason,
          tone: signalTone(signal.level),
        }))
      : [
          { label: 'Récupération', detail: 'Aucun signal défavorable détecté.', tone: 'good' as Tone },
          {
            label: 'Charge récente',
            detail: recentLoad
              ? `${formatNumber(recentLoad.actualLoadTotal)} sur les 7 derniers jours.`
              : 'Charge compatible avec le programme.',
            tone: recentLoadAssessment?.hasOverload ? 'warning' as Tone : 'good' as Tone,
          },
        ]),
    ...(recentLoadAssessment?.signals ?? []).slice(0, 2).map((signal) => ({
      label: 'Charge',
      detail: signal.reason,
      tone: signalTone(signal.level),
    })),
  ]

  const actualPercent = weeklyAssessment.targetLoad
    ? percentageOfTarget(weeklyAssessment.actualLoadToDate, weeklyAssessment.targetLoad)
    : 0
  const projectedPercent = weeklyAssessment.targetLoad
    ? percentageOfTarget(weeklyAssessment.projectedWeekLoad, weeklyAssessment.targetLoad)
    : 0
  const weekStatus = weeklyStatusPill(weeklyAssessment.status)

  return (
    <PageContainer>
      <header className="mb-6 lg:mb-8">
        <p className="oc-page-eyebrow">{formatToday()}</p>
        <h1 className="oc-page-title">Coach</h1>
      </header>

      {dataWarning && (
        <div className="mb-4 flex items-start gap-2 rounded-[14px] border border-[var(--oc-warning)]/25 bg-[var(--oc-warning-soft)] px-4 py-3 text-[14px] text-[var(--oc-warning)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {dataWarning}
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Décision du jour */}
        <Card className="lg:row-span-1" watermark={<CardWatermark variant="waves" rhythm="calm" />}>
          <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--oc-muted)]">
            <span className="h-2 w-2 rounded-full" style={{ background: tone === 'good' ? 'var(--oc-accent)' : tone === 'warning' ? 'var(--oc-warning)' : 'var(--oc-danger)' }} aria-hidden="true" />
            Décision du jour
          </p>
          <h2 className="mt-2 text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--oc-text)] sm:text-[34px]">
            {buildDailyDecisionHeadline(
              readiness.score,
              readiness.criticalCount,
              readiness.warningCount,
              recentLoadAssessment?.hasCritical ?? false,
              recentLoadAssessment?.hasOverload ?? false,
            )}
          </h2>
          <p className="mt-2 max-w-[620px] text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">
            {readinessSummary(readiness.score, attentionSignals.length)}
          </p>

          <div className="mt-6 border-t border-[var(--oc-border)] pt-5">
            {session ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="mr-auto text-[13px] font-medium text-[var(--oc-muted)]">Séance du jour</p>
                  <Pill tone={sessionStatusPill(session.status).tone}>{sessionStatusPill(session.status).label}</Pill>
                  {todayItem && (
                    <Pill tone={decisionPill(todayItem.decision.action).tone}>
                      {decisionPill(todayItem.decision.action).label}
                    </Pill>
                  )}
                </div>
                <h3 className="mt-1 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">
                  {session.title}
                </h3>
                <p className="mt-0.5 text-[15px] text-[var(--oc-muted)]">
                  {[
                    `${session.durationMinutes} min`,
                    humanizeIntensity(session.intensity),
                    session.heartRateZone,
                    humanizeSessionType(session.type),
                  ].filter(Boolean).join(' · ')}
                </p>
                {trainingSession && (
                  <div className="mt-4">
                    <ZoneBar session={trainingSession} />
                  </div>
                )}
                {todayItem && (
                  <p className="mt-4 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
                    {humanizeSessionDecision(todayItem.decision.action, todayItem.decision.reason)}
                  </p>
                )}
                {session.id && (
                  <button
                    type="button"
                    onClick={() => setSelectedSessionId(session.id ?? null)}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--oc-accent)] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                  >
                    Voir la séance
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                {otherSessionsList}
              </>
            ) : (
              <>
                <p className="text-[13px] font-medium text-[var(--oc-muted)]">Aujourd'hui</p>
                <h3 className="mt-1 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">
                  {otherSessionsToday.length > 0 ? 'Pas de course aujourd’hui' : 'Journée de récupération'}
                </h3>
                <p className="mt-0.5 text-[15px] text-[var(--oc-muted)]">
                  {otherSessionsToday.length > 0
                    ? 'Seulement la séance ci-dessous.'
                    : 'Aucune séance prévue. La récupération fait partie du plan.'}
                </p>
                {otherSessionsList}
              </>
            )}
          </div>
        </Card>

        {/* État du jour */}
        <Card kicker="État du jour">
          <div className="flex items-center gap-5">
            <ScoreRing score={readiness.score} tone={tone} />
            <div>
              <p className="text-[24px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">
                {readinessStateLabel(readiness.score, readiness.criticalCount, readiness.warningCount)}
              </p>
              <p className="text-[14px] text-[var(--oc-muted)]">
                {readiness.dataStatus === 'stale'
                  ? `Mesures d'il y a ${readiness.dataAgeDays} j`
                  : 'Mesures du jour'}
              </p>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-[var(--oc-border)] border-t border-[var(--oc-border)]">
            <Indicator
              label="Récupération"
              value={recoveryTone === 'critical' ? 'Faible' : recoveryTone === 'warning' ? 'À surveiller' : 'Bonne'}
              tone={recoveryTone}
            />
            <Indicator
              label="Charge récente"
              value={loadTone === 'critical' ? 'Critique' : loadTone === 'warning' ? 'Élevée' : 'Maîtrisée'}
              tone={loadTone}
            />
            <Indicator
              label="Alertes"
              value={attentionSignals.length === 0 ? 'Aucune' : String(attentionSignals.length)}
              tone={attentionSignals.length === 0 ? 'good' : 'warning'}
            />
          </dl>
        </Card>

        {/* Pourquoi */}
        <Card title="Pourquoi cette décision ?">
          <ul className="-my-3 divide-y divide-[var(--oc-border)]">
            {reasons.map((reason, index) => (
              <ReasonRow key={`${reason.label}-${index}`} {...reason} />
            ))}
          </ul>
        </Card>

        {/* Semaine en cours */}
        <Card
          kicker={weeklyPlan
            ? `${humanizeTrainingPhaseV2(weeklyPlan.phase)} · semaine ${weeklyPlan.phaseWeekIndex}`
            : 'Plan en cours'}
          title="Cette semaine"
          aside={<Pill tone={weekStatus.tone}>{weekStatus.label}</Pill>}
        >
          <dl className="grid grid-cols-3 gap-3">
            <Figure label="Réalisé" value={formatNumber(weeklyAssessment.actualLoadToDate)} />
            <Figure label="Cible" value={weeklyAssessment.targetLoad ? formatNumber(weeklyAssessment.targetLoad) : '—'} />
            <Figure label="Projeté" value={formatNumber(weeklyAssessment.projectedWeekLoad)} />
          </dl>
          <WeekTrajectory actual={actualPercent} projected={projectedPercent} />
          <p className="mt-4 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
            {weeklyAssessment.instruction}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--oc-border)] pt-4 text-[14px]">
            <Detail label="Séances restantes" value={String(weeklyAssessment.remainingSessionsCount)} />
            <Detail label="Charge restante" value={formatNumber(weeklyAssessment.remainingPlannedLoad)} />
            <Detail
              label="Écart projeté"
              value={weeklyAssessment.projectedGapPercent !== undefined ? `${formatSigned(weeklyAssessment.projectedGapPercent)} %` : '—'}
            />
            <Detail label="Confiance" value={formatConfidence(weeklyAssessment.historyConfidenceLevel)} />
          </dl>
        </Card>

        {weeklyDebrief && (
          <WeeklyDebrief debrief={weeklyDebrief} />
        )}
      </div>

      <SidePanel
        open={Boolean(selectedTrainingSession)}
        eyebrow="Coach"
        title={selectedTrainingSession?.title ?? 'Détail de la séance'}
        onClose={() => setSelectedSessionId(null)}
      >
        {selectedTrainingSession && (
          <TrainingDetails
            session={selectedTrainingSession}
            onValidateSession={async (activityId, shoeId) => validateSession(
              selectedTrainingSession.id,
              activityId,
              shoeId,
            )}
          />
        )}
      </SidePanel>
    </PageContainer>
  )
}


function Detail({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-[var(--oc-muted)]">{label}</dt>
      <dd className="font-semibold tabular-nums text-[var(--oc-text)]">{value}</dd>
    </div>
  )
}


const VERDICTS: Record<string, { label: string, tone: Tone }> = {
  overload: { label: 'Surcharge', tone: 'warning' },
  underload: { label: 'Sous-charge', tone: 'warning' },
  balanced: { label: 'Équilibrée', tone: 'good' },
  insufficient: { label: 'Insuffisante', tone: 'warning' },
}

const NEXT_WEEK: Record<string, string> = {
  recover: 'Récupération',
  reduce: 'Alléger',
  increase: 'Augmenter',
  maintain: 'Maintenir',
}


function WeeklyDebrief({
  debrief,
}: {
  debrief: CoachWeeklyDebrief
}) {
  const verdict = VERDICTS[debrief.verdict] ?? { label: debrief.verdict, tone: 'neutral' as Tone }

  return (
    <Card
      className="lg:col-span-2"
      kicker={`Semaine passée · ${formatDebriefPeriod(debrief.weekStart, debrief.weekEnd)}`}
      title={debrief.headline}
      aside={<Pill tone={verdict.tone}>{verdict.label}</Pill>}
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Figure label="Score" value={`${Math.round(debrief.overallScore)}/100`} />
        <Figure
          label="Séances"
          value={`${debrief.completedSessions}/${debrief.plannedSessions}`}
          detail={`${debrief.skippedSessions} manquée${debrief.skippedSessions > 1 ? 's' : ''}`}
        />
        <Figure
          label="Durée"
          value={`${Math.round(debrief.actualDurationMinutes)} min`}
          detail={`${Math.round(debrief.plannedDurationMinutes)} min prévues`}
        />
        <Figure
          label="Charge"
          value={formatNumber(debrief.actualLoad)}
          detail={`${formatNumber(debrief.plannedLoad)} prévue`}
        />
        <Figure
          label="Adhérence"
          value={`${Math.round(debrief.adherenceScore)}/100`}
          detail={`${debrief.supplementarySessions} hors programme`}
        />
      </dl>

      {(debrief.strengths.length > 0 || debrief.warnings.length > 0) && (
        <ul className="mt-5 grid gap-x-8 border-t border-[var(--oc-border)] md:grid-cols-2">
          {debrief.strengths.map((text, index) => (
            <ReasonRow key={`s-${index}`} label="Point fort" detail={text} tone="good" />
          ))}
          {debrief.warnings.map((text, index) => (
            <ReasonRow key={`w-${index}`} label="Point de vigilance" detail={text} tone="warning" />
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--oc-border)] pt-4">
        <span className="text-[14px] text-[var(--oc-text-secondary)]">
          Décision du coach pour cette semaine
        </span>
        <Pill tone="good">{NEXT_WEEK[debrief.adaptationDirection] ?? debrief.adaptationDirection}</Pill>
      </div>
    </Card>
  )
}
