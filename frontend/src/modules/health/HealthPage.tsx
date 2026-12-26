import { EnduranceCard } from './Endurance/EnduranceCard'
import { RecoveryHeartRateCard } from './RecoveryHeartRate/RecoveryHeartRateCard'
import { TimesGroup } from './TimesGroup'
import { HealthJumpBar } from './HealthJumpBar'
import { SleepNightCard } from './SleepNight/SleepNightCard'
import { SleepRegularityCard } from './SleepRegularity/SleepRegularityCard'
import { LoadMonitoringCard } from './LoadMonitoring/LoadMonitoringCard'
import { FormProjectionCard } from './FormProjection/FormProjectionCard'
import { FeelingLoadCard } from './FeelingLoad/FeelingLoadCard'
import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import {
  Activity,
  Heart,
  Moon,
  CircleAlert,
  RefreshCw,
} from 'lucide-react'
import {
  useEffect,
  useState,
} from 'react'

import {
  fetchRecoveryAssessment,
  fetchWellnessTrends,
  type RecoveryAssessment,
  type RecoveryMetricSummary,
  type WellnessMetricTrend,
  type WellnessTrendPoint,
  type WellnessTrends,
} from '../../core/wellness'

import { LineChart } from '../../design-system/charts/LineChart'
import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import { notifyTrainingSessionUpdated } from '../../core/events'
import { fetchIntervalsConnection, syncIntervals } from '../../core/integrations/api'
import { fetchCorosConnection, syncCorosHistory } from '../../core/integrations/coros'
import { useCoachToday } from '../coach/useCoachToday'
import { CorosFitnessCard } from '../fitness/CorosFitnessCard'
import { LongTermTrends } from './LongTermTrends/LongTermTrends'
import { ReadinessHero } from '../today/parts'
import { CheckInCard } from './CheckInCard'
import { MetricTrendTile } from './FormeParts'
import { GuideRows } from './guide/HowToRead'
import { freshnessReading, personalReading, type GuideKey } from './guide/guides'
import { RegularityCard } from '../widgets/RegularityCard'

type WindowSize = 7 | 14 | 30
type HealthSectionKey = 'cardio' | 'recovery' | 'sleep'

const HEALTH_SECTIONS = [
  { key: 'cardio', title: 'Cardio', description: 'Fréquence cardiaque et santé cardiovasculaire', icon: Heart, metrics: ['resting_hr', 'avg_hr', 'min_hr', 'max_hr', 'avg_sleeping_hr'], trends: ['resting_hr'] },
  { key: 'recovery', title: 'Récupération', description: 'VFC, stress et charge d’entraînement', icon: Activity, metrics: ['hrv', 'hrv_baseline', 'stress_avg', 'fitness_ctl', 'fatigue_atl'], trends: ['hrv', 'fitness_ctl', 'fatigue_atl', 'stress_avg'] },
  { key: 'sleep', title: 'Sommeil', description: 'Qualité, durée et phases du sommeil', icon: Moon, metrics: ['sleep_score', 'sleep_seconds', 'sleep_deep_seconds', 'sleep_light_seconds', 'sleep_rem_seconds', 'sleep_awake_seconds'], trends: ['sleep_score', 'sleep_seconds'] },
] as const

const METRICS = [
  { key: 'hrv', label: 'VFC nocturne', unit: 'ms', group: 'Récupération' },
  { key: 'hrv_baseline', label: 'Norme de VFC', unit: 'ms', group: 'Récupération' },
  { key: 'resting_hr', label: 'FC au repos', unit: 'bpm', group: 'Cardiaque' },
  { key: 'avg_hr', label: 'FC moyenne', unit: 'bpm', group: 'Cardiaque' },
  { key: 'min_hr', label: 'FC minimale', unit: 'bpm', group: 'Cardiaque' },
  { key: 'max_hr', label: 'FC maximale', unit: 'bpm', group: 'Cardiaque' },
  { key: 'avg_sleeping_hr', label: 'FC moyenne sommeil', unit: 'bpm', group: 'Cardiaque' },
  { key: 'sleep_score', label: 'Score sommeil', unit: '%', group: 'Sommeil' },
  { key: 'sleep_seconds', label: 'Durée sommeil', unit: 'duration', group: 'Sommeil' },
  { key: 'sleep_deep_seconds', label: 'Sommeil profond', unit: 'duration', group: 'Sommeil' },
  { key: 'sleep_light_seconds', label: 'Sommeil léger', unit: 'duration', group: 'Sommeil' },
  { key: 'sleep_rem_seconds', label: 'Sommeil paradoxal', unit: 'duration', group: 'Sommeil' },
  { key: 'sleep_awake_seconds', label: 'Temps éveillé', unit: 'duration', group: 'Sommeil' },
  { key: 'stress_avg', label: 'Stress moyen', unit: 'score', group: 'Autres mesures' },
  { key: 'spo2', label: 'SpO₂', unit: '%', group: 'Autres mesures' },
  { key: 'steps', label: 'Pas', unit: 'pas', group: 'Autres mesures' },
  { key: 'fitness_ctl', label: 'CTL', unit: 'load', group: 'Charge' },
  { key: 'fatigue_atl', label: 'ATL', unit: 'load', group: 'Charge' },
] as const


/** Tuiles « tendances » de l'onglet Forme, dans l'ordre d'affichage. */
const TREND_TILES: Array<{
  key: keyof WellnessTrends['metrics']
  label: string
  section: HealthSectionKey
}> = [
  { key: 'hrv', label: 'VFC nocturne', section: 'recovery' },
  { key: 'resting_hr', label: 'FC au repos', section: 'cardio' },
  { key: 'sleep_score', label: 'Score sommeil', section: 'sleep' },
  { key: 'sleep_seconds', label: 'Durée de sommeil', section: 'sleep' },
  { key: 'fitness_ctl', label: 'Forme (CTL)', section: 'recovery' },
  { key: 'fatigue_atl', label: 'Fatigue (ATL)', section: 'recovery' },
  { key: 'stress_avg', label: 'Stress moyen', section: 'recovery' },
  { key: 'hrv_baseline', label: 'Norme de VFC', section: 'recovery' },
]

const SERIES_LABELS: Record<string, string> = {
  sleep_hrv: 'VFC nocturne',
  heart_rate: 'Fréquence cardiaque',
  stress: 'Stress',
  spo2: 'SpO₂',
  respiration_rate: 'Fréquence respiratoire',
  temperature: 'Température',
}


type SyncSource = 'coros' | 'intervals'

export function HealthPage({
  onOpenFeeling,
}: {
  onOpenFeeling: () => void
}) {
  const { coach, loading: coachLoading } = useCoachToday()
  const [assessment, setAssessment] = useState<RecoveryAssessment | null>(null)
  const [trends, setTrends] = useState<WellnessTrends | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [windowSize, setWindowSize] = useState<WindowSize>(7)
  const [refreshKey, setRefreshKey] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const { toast } = useToast()
  const [lastCorosSyncAt, setLastCorosSyncAt] = useState<Date | null>(null)
  const [syncSource, setSyncSource] = useState<SyncSource | null>(null)
  const [relativeTimeNow, setRelativeTimeNow] = useState(() => Date.now())
  const [selectedSection, setSelectedSection] = useState<HealthSectionKey | null>(null)

  useEffect(() => {
    const interval = window.setInterval(() => setRelativeTimeNow(Date.now()), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError(null)

    fetchRecoveryAssessment()
      .then(async (assessmentResult) => {
        const [trendsResult, corosConnection, intervalsConnection] = await Promise.all([
          fetchWellnessTrends(30),
          fetchCorosConnection().catch(() => null),
          fetchIntervalsConnection().catch(() => null),
        ])
        if (mounted) {
          setAssessment(assessmentResult)
          setTrends(trendsResult)
          // COROS d'abord ; sinon la montre reliée par Intervals.icu.
          const corosLinked = Boolean(corosConnection?.connected && corosConnection.enabled)
          const intervalsLinked = Boolean(intervalsConnection?.enabled && intervalsConnection.api_key_configured)
          const source: SyncSource | null = corosLinked ? 'coros' : intervalsLinked ? 'intervals' : null
          setSyncSource(source)
          const syncedAt = source === 'coros' ? corosConnection?.last_synced_at : source === 'intervals' ? intervalsConnection?.last_synced_at : null
          setLastCorosSyncAt(syncedAt ? parseUtcTimestamp(syncedAt) : null)
        }
      })
      .catch((reason: unknown) => {
        if (mounted) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Impossible de charger les données Santé.',
          )
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [refreshKey])

  /** Vraie synchro (COROS ou Intervals.icu, une quinzaine de secondes), puis relecture de la page. */
  async function handleSync() {
    const name = syncSource === 'intervals' ? 'Intervals.icu' : 'COROS'
    setSyncing(true)
    try {
      let message = 'Tes données santé et tes sorties sont à jour.'
      if (syncSource === 'intervals') {
        await syncIntervals(7)
      } else {
        const result = await syncCorosHistory()
        if (result.skipped.length) message = `Données reçues, sauf : ${result.skipped.join(', ')}.`
      }
      toast({ type: 'success', title: `Synchro ${name} terminée`, message })
      setRefreshKey((value) => value + 1)
      // Le score de forme dépend de ces mesures.
      notifyTrainingSessionUpdated()
    } catch (reason) {
      toast({
        type: 'error',
        title: `Synchro ${name} impossible`,
        message: reason instanceof Error ? reason.message : 'Réessaie dans quelques minutes.',
        actionLabel: 'Réessayer',
        onAction: () => void handleSync(),
      })
    } finally {
      setSyncing(false)
    }
  }

  const selectedWindow = assessment?.windows.find(
    (item) => item.days === windowSize,
  )

  const trendPoints = (key: keyof WellnessTrends['metrics']): WellnessTrendPoint[] => {
    const points = trends?.metrics[key]?.points ?? []
    if (!trends) return []
    const end = new Date(`${trends.end_date}T12:00:00`)
    end.setDate(end.getDate() - windowSize + 1)
    const cutoff = end.toISOString().slice(0, 10)
    return points.filter((point) => point.date >= cutoff)
  }

  return (
    <main
      className="
        mx-auto w-full max-w-[1180px]
        px-4 pb-28 pt-6
        sm:px-6
        lg:px-10 lg:pb-16 lg:pt-10
      "
    >
      <div className="space-y-6">
        <header className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-medium text-[var(--oc-muted)]">
              Récupération et condition
            </p>
            <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
              Ta forme
            </h1>
          </div>
          {/* La date de la dernière synchro est dans le bouton : moins de place prise. */}
          {syncSource && <button
            type="button"
            onClick={() => void handleSync()}
            disabled={syncing}
            aria-busy={syncing}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] py-2 pl-3 pr-4 text-left transition hover:border-[var(--oc-border-strong)] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 shrink-0 text-[var(--oc-accent)] ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="flex flex-col leading-tight">
              <span className="text-[14px] font-semibold text-[var(--oc-text)]">{syncSource === 'intervals' ? 'Synchro Intervals' : 'Synchro COROS'}</span>
              <span className="text-[13px] text-[var(--oc-muted)]" aria-live="polite">
                {syncing
                  ? 'En cours…'
                  : lastCorosSyncAt
                    ? formatRelativeRefresh(lastCorosSyncAt, relativeTimeNow)
                    : 'Jamais synchronisé'}
              </span>
            </span>
          </button>}
        </header>

        <HealthJumpBar />

        <div id="forme-jour" className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-stretch">
          <ReadinessHero
            rhythm="lively"
            readiness={coach?.readiness ?? null}
            loading={coachLoading}
            onOpen={() => setSelectedSection('recovery')}
          />
          <CheckInCard onOpen={onOpenFeeling} />
        </div>

        {loading && !assessment && (
          <div className="flex min-h-48 items-center justify-center">
            <LoadingBar />
          </div>
        )}

        {!loading && error && (
          <div className="flex items-start gap-3 rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-5 text-[14px] text-[var(--oc-danger)]">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Données de santé indisponibles</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}

        {!error && assessment && trends && (
          <>
            <section id="forme-tendances" aria-label="Tendances" className="scroll-mt-24">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
                <div>
                  <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tendances</h2>
                  <p className="text-[13px] text-[var(--oc-muted)]">
                    {selectedWindow
                      ? `${selectedWindow.recorded_days} jours mesurés sur ${selectedWindow.days}`
                      : 'Données indisponibles'}
                  </p>
                </div>
                <div role="group" aria-label="Période d’historique" className="flex gap-1 rounded-full bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]">
                  {([7, 14, 30] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setWindowSize(days)}
                      aria-pressed={windowSize === days}
                      className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition ${windowSize === days ? 'bg-[var(--oc-surface)] text-[var(--oc-text)] shadow-sm ring-1 ring-[var(--oc-border)]' : 'text-[var(--oc-muted)] hover:text-[var(--oc-text)]'}`}
                    >
                      {days} j
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {TREND_TILES.map((tile) => {
                  const metric = selectedWindow?.metrics[tile.key]
                  const definition = METRICS.find((item) => item.key === tile.key)
                  const unit = definition?.unit ?? ''
                  return (
                    <MetricTrendTile
                      key={tile.key}
                      label={tile.label}
                      value={metric?.current == null ? '—' : formatMetric(metric.current, unit)}
                      detail={metric?.average == null ? 'Pas de moyenne' : `moy. ${windowSize} j : ${formatMetric(metric.average, unit)}`}
                      chip={deltaChip(metric?.current ?? null, metric?.average ?? null, unit)}
                      points={trendPoints(tile.key)}
                      onOpen={() => setSelectedSection(tile.section)}
                    />
                  )
                })}
              </div>
            </section>

            <CorosFitnessCard key={`coros-${refreshKey}`} />

            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <RegularityCard key={`regularite-${refreshKey}`} />
              <div id="forme-temps" className="scroll-mt-24">
                <TimesGroup refreshKey={refreshKey} />
              </div>
            </div>

            <div id="forme-charge" className="scroll-mt-24">
              <FeelingLoadCard key={`charge-${refreshKey}`} />
            </div>

            <FormProjectionCard key={`jour-j-${refreshKey}`} />

            <LoadMonitoringCard key={`rythme-${refreshKey}`} />

            <EnduranceCard key={`endurance-${refreshKey}`} />

            <RecoveryHeartRateCard key={`recuperation-${refreshKey}`} />

            <div id="forme-progression" className="scroll-mt-24">
              <LongTermTrends key={`tendances-${refreshKey}`} />
            </div>

            <SidePanel
              open={selectedSection !== null}
              title={HEALTH_SECTIONS.find((section) => section.key === selectedSection)?.title ?? 'Détail santé'}
              eyebrow="Suivi physiologique"
              onClose={() => setSelectedSection(null)}
            >
              {selectedSection && selectedWindow && (() => {
                const section = HEALTH_SECTIONS.find((item) => item.key === selectedSection)!
                const sectionMetrics = section.metrics
                const trendKeys = section.trends
                return (
                  <div className="space-y-5">
                    <div>
                      <p className="text-sm text-[var(--oc-text-secondary)]">{section.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[13px] text-[var(--oc-muted)]">
                        <span className="rounded-lg bg-[var(--oc-surface-muted)] px-2.5 py-1">{windowSize} derniers jours</span>
                        <span className="rounded-lg bg-[var(--oc-surface-muted)] px-2.5 py-1">{selectedWindow.recorded_days}/{selectedWindow.days} jours couverts</span>
                      </div>
                    </div>

                    {selectedSection === 'sleep' && <SleepNightCard />}
                    {selectedSection === 'sleep' && <SleepRegularityCard />}

                    <section>
                      <h3 className="mb-2 text-sm font-semibold text-[var(--oc-text)]">Comment lire tes chiffres</h3>
                      <GuideRows items={sectionGuides(selectedSection, selectedWindow.metrics)} />
                    </section>

                    <section>
                      <h3 className="mb-2 text-sm font-semibold text-[var(--oc-text)]">Indicateurs détaillés</h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {sectionMetrics.map((key) => {
                          const definition = METRICS.find((item) => item.key === key)!
                          return (
                            <MetricTile
                              key={key}
                              label={definition.label}
                              unit={definition.unit}
                              metric={selectedWindow.metrics[key]}
                            />
                          )
                        })}
                      </div>
                    </section>

                    <section>
                      <h3 className="mb-2 text-sm font-semibold text-[var(--oc-text)]">Évolution</h3>
                      <div className="space-y-3">
                        {trendKeys.map((key) => {
                          const trendTitle: Record<string, string> = {
                            hrv: 'VFC nocturne',
                            resting_hr: 'Fréquence cardiaque au repos',
                            sleep_score: 'Score de sommeil',
                            sleep_seconds: 'Durée du sommeil',
                            fitness_ctl: 'Charge chronique · CTL',
                            fatigue_atl: 'Charge aiguë · ATL',
                            stress_avg: 'Stress moyen',
                          }
                          const trendUnit: Record<string, string> = {
                            hrv: 'ms', resting_hr: 'bpm', sleep_score: '%',
                            sleep_seconds: 'duration', fitness_ctl: 'load',
                            fatigue_atl: 'load', stress_avg: 'score',
                          }
                          const trend = trends.metrics[key as keyof typeof trends.metrics]
                          if (!trend) return null
                          return (
                            <TrendChart
                              key={key}
                              title={trendTitle[key] ?? key}
                              unit={trendUnit[key] ?? ''}
                              trend={trend}
                              days={windowSize}
                              endDate={trends.end_date}
                            />
                          )
                        })}
                      </div>
                    </section>

                    {assessment.time_series.filter((series) => {
                      if (selectedSection === 'cardio') return series.metric === 'heart_rate'
                      if (selectedSection === 'recovery') return series.metric === 'sleep_hrv' || series.metric === 'stress'
                      return series.metric === 'respiration_rate' || series.metric === 'temperature'
                    }).length > 0 && (
                      <section>
                        <h3 className="mb-2 text-sm font-semibold text-[var(--oc-text)]">Mesures détaillées importées</h3>
                        <div className="space-y-2">
                          {assessment.time_series.filter((series) => {
                            if (selectedSection === 'cardio') return series.metric === 'heart_rate'
                            if (selectedSection === 'recovery') return series.metric === 'sleep_hrv' || series.metric === 'stress'
                            return series.metric === 'respiration_rate' || series.metric === 'temperature'
                          }).map((series) => (
                            <div key={series.metric} className="rounded-[8px] border border-[var(--oc-border)] p-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-[var(--oc-text)]">{SERIES_LABELS[series.metric] ?? series.metric}</p>
                                <span className="text-[13px] text-[var(--oc-muted)]">{series.sample_count} mesures</span>
                              </div>
                              <p className="mt-2 text-xl font-bold text-[var(--oc-text)]">{formatNumber(series.current)} <span className="text-[13px] font-medium text-[var(--oc-muted)]">{series.unit ?? ''}</span></p>
                              <div className="mt-2 grid grid-cols-3 gap-2">
                                <MiniValue label="Moyenne" value={formatNumber(series.average)} />
                                <MiniValue label="Minimum" value={formatNumber(series.minimum)} />
                                <MiniValue label="Maximum" value={formatNumber(series.maximum)} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )
              })()}
            </SidePanel>

            <p className="px-1 text-[13px] text-[var(--oc-muted)]">
              Source {assessment.provider === 'opencoach' ? 'OpenCoach' : assessment.provider} · dernière journée {assessment.source_date ? formatDate(assessment.source_date) : 'aucune'} · {statusLabel(assessment.data_status, assessment.data_age_days)}
            </p>

            <p className="px-1 text-[13px] leading-relaxed text-[var(--oc-muted)]">
              Les valeurs absentes sont affichées « — » et ne sont jamais remplacées par zéro. Ces indicateurs décrivent les mesures enregistrées ; ils ne constituent pas un diagnostic médical et ne modifient pas automatiquement ton score de forme.
            </p>
          </>
        )}
      </div>
    </main>
  )
}


type WindowMetrics = Record<string, { current?: number | null, average?: number | null } | undefined>

/** Fiches de lecture d'une rubrique, avec une phrase sur les chiffres de l'athlète. */
function sectionGuides(section: HealthSectionKey, metrics: WindowMetrics): Array<{ guide: GuideKey, personal?: string | null }> {
  const reading = (guide: GuideKey, key: string) => personalReading(guide, metrics[key]?.current, metrics[key]?.average)
  if (section === 'cardio') return [{ guide: 'resting_hr', personal: reading('resting_hr', 'resting_hr') }]
  if (section === 'sleep') return [{ guide: 'sleep', personal: reading('sleep', 'sleep_seconds') }]
  const freshness = freshnessReading(metrics.fitness_ctl?.current, metrics.fatigue_atl?.current)
  return [
    { guide: 'readiness' },
    { guide: 'hrv', personal: reading('hrv', 'hrv') },
    { guide: 'form', personal: freshness ? `${freshness.value > 0 ? '+' : ''}${freshness.value} : ${freshness.text}` : null },
    { guide: 'ctl' },
    { guide: 'atl' },
    { guide: 'stress', personal: reading('stress', 'stress_avg') },
  ]
}

function TrendChart({
  title,
  unit,
  trend,
  days,
  endDate,
}: {
  title: string
  unit: string
  trend: WellnessMetricTrend
  days: WindowSize
  endDate: string
}) {
  const end = new Date(`${endDate}T12:00:00`).getTime()
  const start = end - (days - 1) * 24 * 60 * 60 * 1000
  const points = trend.points.filter((point) => {
    const timestamp = new Date(`${point.date}T12:00:00`).getTime()
    return timestamp >= start && timestamp <= end
  })

  const values = points.map((point) => point.value)
  const average = values.length > 0
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null
  const latest = points[points.length - 1]
  const pointByDate = new Map(points.map((point) => [point.date, point]))
  const chartPoints = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${endDate}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - (days - 1 - index))
    const dateKey = date.toISOString().slice(0, 10)
    const point = pointByDate.get(dateKey)
    return {
      id: dateKey,
      label: formatDate(dateKey),
      value: point?.value ?? null,
    }
  })


  return (
    <LineChart
      title={title}
      points={chartPoints}
      valueFormatter={(value) => formatMetric(value, unit)}
      latestValue={latest ? formatMetric(latest.value, unit) : '—'}
      averageValue={average == null ? '—' : formatMetric(average, unit)}
      startLabel={chartPoints[0].label}
      endLabel={chartPoints[chartPoints.length - 1].label}
      emptyMessage={`Aucune donnée sur ${days} jours`}
      ariaLabel={`Évolution de ${title} sur ${days} jours`}
      headerMeta={`${points.length} j`}
    />
  )
}

function MetricTile({
  label,
  unit,
  metric,
}: {
  label: string
  unit: string
  metric: RecoveryMetricSummary | undefined
}) {
  const value = metric?.current
  return (
    <article className="min-w-0 rounded-lg border border-[var(--oc-border)] bg-[var(--oc-page)]/70 p-3 transition-colors hover:border-[var(--oc-border-strong)]">
      <div className="flex items-start justify-between gap-3">
        <p className="oc-type-body font-semibold leading-snug text-[var(--oc-text-secondary)]">{label}</p>
        <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[var(--oc-accent)]" aria-hidden="true" />
      </div>
      <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-[var(--oc-text)]">
        {value == null ? '—' : formatMetric(value, unit)}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[var(--oc-border)] pt-2">
        <div className="min-w-0">
          <p className="oc-type-caption">Moyenne</p>
          <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-[var(--oc-text-secondary)]">{metric?.average == null ? '—' : formatMetric(metric.average, unit)}</p>
        </div>
        <div className="min-w-0">
          <p className="oc-type-caption">Mesures</p>
          <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-[var(--oc-text-secondary)]">{metric?.sample_count ?? 0}</p>
        </div>
        <div className="min-w-0">
          <p className="oc-type-caption">Jours couverts</p>
          <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-[var(--oc-text-secondary)]">{metric?.coverage_days ?? 0}</p>
        </div>
      </div>
    </article>
  )
}

function MiniValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
      <p className="mt-0.5 oc-type-body font-semibold text-[var(--oc-text-secondary)]">{value}</p>
    </div>
  )
}

/** « +3 ms vs moy. », ou « dans ta moyenne » si l'écart est sous 2 %. */
function deltaChip(current: number | null, average: number | null, unit: string): string | null {
  if (current == null || average == null) return null
  const difference = current - average
  if (Math.abs(difference) <= Math.abs(average) * 0.02) return 'dans ta moyenne'
  const magnitude = formatMetric(Math.abs(difference), unit)
  return `${difference > 0 ? '+' : '−'}${magnitude} vs moy.`
}

function formatMetric(value: number, unit: string): string {
  if (unit === 'duration') return formatDuration(value)
  if (unit === 'pas') return Math.round(value).toLocaleString('fr-FR')
  if (unit === 'load') return value.toFixed(1).replace('.', ',')
  return `${Number.isInteger(value) ? value : value.toFixed(1).replace('.', ',')} ${unit}`.trim()
}

function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours} h ${String(minutes).padStart(2, '0')}`
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`))
}


function parseUtcTimestamp(value: string): Date | null {
  // SQLAlchemy stores this UTC timestamp without tzinfo; restore the UTC marker
  // before parsing so browsers in another timezone display the right instant.
  const normalized = /(?:Z|[+-]\\d{2}:?\\d{2})$/i.test(value) ? value : `${value}Z`
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatRelativeRefresh(value: Date, nowTimestamp: number): string {
  const elapsedMs = Math.max(0, nowTimestamp - value.getTime())
  const elapsedMinutes = Math.floor(elapsedMs / 60_000)
  const elapsedHours = Math.floor(elapsedMs / 3_600_000)

  if (elapsedMinutes < 1) return 'À l’instant'
  if (elapsedMinutes < 60) return `Il y a ${elapsedMinutes} min`
  if (elapsedHours < 24) return `Il y a ${elapsedHours} h`

  const yesterday = new Date(nowTimestamp)
  yesterday.setDate(yesterday.getDate() - 1)
  const sameDay = value.getFullYear() === yesterday.getFullYear()
    && value.getMonth() === yesterday.getMonth()
    && value.getDate() === yesterday.getDate()

  if (sameDay) {
    return `Hier à ${new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(value)}`
  }

  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(value)
}

function statusLabel(status: string, age: number | null): string {
  if (status === 'fresh') return 'Données du jour disponibles'
  if (status === 'stale') return `Dernière donnée : J-${age ?? '?'}`
  return 'Aucune donnée quotidienne disponible'
}
