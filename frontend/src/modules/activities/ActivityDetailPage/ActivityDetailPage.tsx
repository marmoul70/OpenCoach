import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  Gauge,
  HeartPulse,
  Mountain,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react'

import {
  fetchActivityDetail,
  type ActivityDetailResponse,
} from '../../../core/activities'
import type { ActivityRef } from '../activityRoute'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { ActivityMap } from '../ActivityMap/ActivityMap'
import { ActivityStreamsSection } from '../ActivityStreams/ActivityStreamsSection'

import { buildActivityMetrics, type MetricIcon } from './activityMetrics'
import { ActivityEquipmentCard } from './ActivityEquipmentCard'
import { AthleteFeelCard } from './AthleteFeelCard'
import { BestEffortsCard } from './BestEffortsCard'
import { ClimbsCard } from './ClimbsCard'
import { ActivityWeatherCard } from './ActivityWeatherCard'
import { CoachAnalysisCard } from './CoachAnalysisCard'
import { LinkedSessionCard } from './LinkedSessionCard'
import { CARD, CARD_TITLE } from './styles'

const ICONS: Record<MetricIcon, typeof Activity> = {
  distance: Footprints,
  duration: Timer,
  pace: Gauge,
  trend: TrendingUp,
  elevation: Mountain,
  heart: HeartPulse,
  power: Zap,
  cadence: Activity,
  calories: Flame,
}

interface Props {
  activity: ActivityRef
  onBack: () => void
  onNavigate: (activity: ActivityRef) => void
}

export function ActivityDetailPage({ activity, onBack, onNavigate }: Props) {
  const [detail, setDetail] = useState<ActivityDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [highlight, setHighlight] = useState<DistanceRange | null>(null)
  const { provider, providerActivityId } = activity

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    setHoverIndex(null)
    setHighlight(null)
    fetchActivityDetail(provider, providerActivityId)
      .then(value => { if (active) setDetail(value) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Impossible de charger la sortie.') })
      .finally(() => { if (active) setLoading(false) })
    window.scrollTo({ top: 0 })
    return () => { active = false }
  }, [provider, providerActivityId])

  const built = useMemo(() => (detail ? buildActivityMetrics(detail) : null), [detail])

  const previous = detail?.navigation?.previous ?? null
  const next = detail?.navigation?.next ?? null
  const chart = detail?.detail?.chart ?? []
  const hoverPoint = hoverIndex != null ? chart[hoverIndex] ?? null : null
  const feel = detail?.athlete_feel ?? null
  const watchEffort = feel ? null : built?.effort.effort ?? null

  return (
    <div className="space-y-4 pb-10">
      <nav className="flex items-center justify-between gap-2" aria-label="Navigation entre les sorties">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-semibold text-[var(--oc-muted)] hover:text-[var(--oc-text)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Activités
        </button>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={!previous}
            onClick={() => previous && onNavigate({ provider: previous.provider, providerActivityId: previous.provider_activity_id })}
            title={previous ? `Sortie précédente : ${previous.name}` : undefined}
            aria-label="Sortie précédente"
            className="rounded-full border border-[var(--oc-border)] p-2 text-[var(--oc-muted)] disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && onNavigate({ provider: next.provider, providerActivityId: next.provider_activity_id })}
            title={next ? `Sortie suivante : ${next.name}` : undefined}
            aria-label="Sortie suivante"
            className="rounded-full border border-[var(--oc-border)] p-2 text-[var(--oc-muted)] disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {loading && <div className="flex min-h-48 items-center justify-center text-sm text-[var(--oc-muted-soft)]">Chargement de la sortie…</div>}
      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-sm text-red-500">{error}</div>}

      {!loading && detail && built && (
        <>
          <header className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.045] p-4 sm:p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-400">
              {detail.sport_type} · {detail.provider.toUpperCase()}{(detail.equipment?.watch ?? detail.device_name) ? ` · ${detail.equipment?.watch ?? detail.device_name}` : ''}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--oc-text)] sm:text-3xl">{detail.name}</h1>
            <p className="mt-1 text-sm capitalize text-[var(--oc-muted)]">
              {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(detail.start_at_local ?? detail.start_at))}
            </p>
            {detail.training_session && (
              <p className="mt-3 inline-flex rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Séance du coach : {detail.training_session.title}
              </p>
            )}
          </header>

          <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {built.metrics.map(metric => {
              const Icon = ICONS[metric.icon]
              return (
                <div key={metric.label} className="rounded-xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3 dark:bg-[var(--oc-surface)]/[0.025]">
                  <div className="flex items-center gap-1.5 text-[var(--oc-muted-soft)]">
                    <Icon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-[9px] font-semibold uppercase tracking-[0.08em]">{metric.label}</span>
                  </div>
                  <p className="mt-1.5 text-lg font-bold tabular-nums text-[var(--oc-text)]">{metric.value}</p>
                </div>
              )
            })}
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-4">
              {detail.detail?.available && (
                <ActivityMap key={detail.id} chart={detail.detail.chart} zones={detail.detail.heart_rate_zones} hoverPoint={hoverPoint} highlight={highlight} />
              )}
              <ActivityStreamsSection view={detail.detail} hoverIndex={hoverIndex} onHover={setHoverIndex} highlight={highlight} />
              <ClimbsCard climbs={detail.climbs ?? []} selected={highlight} onSelect={setHighlight} />
              <BestEffortsCard efforts={detail.best_efforts} selected={highlight} onSelect={setHighlight} />
              {!detail.detail?.available && (
                <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-xs text-amber-700 dark:text-amber-300">
                  Courbes, zones et tours indisponibles : le détail de cette sortie n'a pas été importé.
                </p>
              )}
            </div>
            <aside className="space-y-4">
              <AthleteFeelCard feel={feel} />
              <CoachAnalysisCard analysis={detail.coach_analysis} />
              <LinkedSessionCard session={detail.training_session} />
              <ActivityWeatherCard activityId={detail.id} />
              <ActivityEquipmentCard key={detail.id} activityId={detail.id} equipment={detail.equipment} />
              {(built.effort.aerobic || built.effort.anaerobic || built.effort.focus || watchEffort || built.effort.movingPace) && (
                <section className={CARD} aria-label="Bilan de la montre">
                  <h2 className={CARD_TITLE}>Bilan de la montre</h2>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    {built.effort.movingPace && <div><dt className="text-[var(--oc-muted-soft)]">Allure en mouvement</dt><dd className="mt-1 font-semibold text-[var(--oc-text-secondary)]">{built.effort.movingPace}</dd></div>}
                    {built.effort.aerobic && <div><dt className="text-[var(--oc-muted-soft)]">Effet aérobie</dt><dd className="mt-1 font-semibold text-[var(--oc-text-secondary)]">{built.effort.aerobic}</dd></div>}
                    {built.effort.anaerobic && <div><dt className="text-[var(--oc-muted-soft)]">Effet anaérobie</dt><dd className="mt-1 font-semibold text-[var(--oc-text-secondary)]">{built.effort.anaerobic}</dd></div>}
                    {built.effort.focus && <div><dt className="text-[var(--oc-muted-soft)]">Objectif physiologique</dt><dd className="mt-1 font-semibold text-[var(--oc-text-secondary)]">{built.effort.focus}</dd></div>}
                    {watchEffort && <div><dt className="text-[var(--oc-muted-soft)]">Effort perçu</dt><dd className="mt-1 font-semibold text-[var(--oc-text-secondary)]">{watchEffort}</dd></div>}
                  </dl>
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
