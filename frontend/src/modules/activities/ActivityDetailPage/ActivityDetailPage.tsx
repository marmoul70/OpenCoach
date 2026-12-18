import { fetchActivityPassages, type ActivityPassages } from '../../../core/activities/passagesApi'
import { RoutePassagesCard } from './Passages'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SportPicker } from './SportPicker'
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
import { FuelCard } from '../../nutrition/stock/FuelCard'
import { ExportGpxButton } from './ExportGpxButton'
import { LinkedRaceCard } from './LinkedRaceCard'
import { LinkedSessionCard } from './LinkedSessionCard'
import { MarkRaceButton } from './MarkRaceButton'
import { MissingDetailNotice } from './MissingDetailNotice'
import { CARD, CARD_TITLE } from './styles'
import { CardWatermark } from '../../../components/ui/CardWatermark'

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
  const [reloadKey, setReloadKey] = useState(0)
  const shownActivity = useRef<string | null>(null)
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
    // Remonter en haut seulement quand on change de sortie (pas après une récupération).
    const key = `${provider}/${providerActivityId}`
    if (shownActivity.current !== key) window.scrollTo({ top: 0 })
    shownActivity.current = key
    return () => { active = false }
  }, [provider, providerActivityId, reloadKey])

  const built = useMemo(() => (detail ? buildActivityMetrics(detail) : null), [detail])

  // Passages au même endroit : calcul plus long, chargé après la page.
  const [passages, setPassages] = useState<ActivityPassages | null>(null)
  const detailId = detail?.id
  useEffect(() => {
    setPassages(null)
    if (!detailId) return
    let active = true
    fetchActivityPassages(detailId)
      .then(value => { if (active) setPassages(value) })
      .catch(() => { if (active) setPassages(null) })
    return () => { active = false }
  }, [detailId])

  const previous = detail?.navigation?.previous ?? null
  const next = detail?.navigation?.next ?? null
  const chart = detail?.detail?.chart ?? []
  // Vrai profil de la sortie pour le filigrane des chiffres clés.
  const chartPoints = detail?.detail?.chart
  const altitudeProfile = useMemo(
    () => (chartPoints ?? []).map(point => point.altitude_m).filter((value): value is number => value != null),
    [chartPoints],
  )
  const hoverPoint = hoverIndex != null ? chart[hoverIndex] ?? null : null
  const feel = detail?.athlete_feel ?? null
  const watchEffort = feel ? null : built?.effort.effort ?? null

  return (
    <div className="space-y-5 pb-10">
      <nav className="flex items-center justify-between gap-2" aria-label="Navigation entre les sorties">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[15px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Activités
        </button>
        <div className="flex items-center gap-2">
          {!loading && detail && chart.some(point => point.latitude != null && point.longitude != null) && (
            <ExportGpxButton key={detail.id} activityId={detail.id} title={detail.name} />
          )}
          <button
            type="button"
            disabled={!previous}
            onClick={() => previous && onNavigate({ provider: previous.provider, providerActivityId: previous.provider_activity_id })}
            title={previous ? `Sortie précédente : ${previous.name}` : undefined}
            aria-label="Sortie précédente"
            className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2 text-[var(--oc-text)] hover:border-[var(--oc-border-strong)] disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && onNavigate({ provider: next.provider, providerActivityId: next.provider_activity_id })}
            title={next ? `Sortie suivante : ${next.name}` : undefined}
            aria-label="Sortie suivante"
            className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2 text-[var(--oc-text)] hover:border-[var(--oc-border-strong)] disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {loading && <div className="flex min-h-48 items-center justify-center text-[14px] text-[var(--oc-muted)]">Chargement de la sortie…</div>}
      {error && <div className="rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-4 text-[14px] text-[var(--oc-danger)]">{error}</div>}

      {!loading && detail && built && (
        <>
          <header>
            <p className="text-[15px] font-medium text-[var(--oc-muted)] first-letter:uppercase">
              {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(detail.start_at_local ?? detail.start_at))}
            </p>
            <h1 className="mt-1 text-[30px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[40px]">{detail.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] font-semibold">
              <SportPicker
                activityId={detail.id}
                sportType={detail.sport_type}
                onChange={sportType => setDetail(current => current && { ...current, sport_type: sportType })}
              />
              {(detail.equipment?.watch ?? detail.device_name) && (
                <span className="rounded-full bg-[var(--oc-surface-muted)] px-3 py-1 text-[var(--oc-muted)] ring-1 ring-[var(--oc-border)]">
                  {detail.equipment?.watch ?? detail.device_name}
                </span>
              )}
              {detail.training_session && (
                <span className="rounded-full bg-[var(--oc-accent-soft)] px-3 py-1 text-[var(--oc-accent)]">
                  Séance du coach : {detail.training_session.title}
                </span>
              )}
              <MarkRaceButton key={detail.id} detail={detail} onSaved={() => setReloadKey(key => key + 1)} />
            </div>
          </header>

          {detail.detail?.available && (
            <ActivityMap key={detail.id} chart={detail.detail.chart} zones={detail.detail.heart_rate_zones} hoverPoint={hoverPoint} highlight={highlight} />
          )}

          <section aria-label="Chiffres clés" className="oc-watermarked grid grid-cols-2 gap-x-4 gap-y-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 sm:grid-cols-4">
            <CardWatermark variant="strata" profile={altitudeProfile} />
            {built.metrics.map((metric, index) => {
              const Icon = ICONS[metric.icon]
              return (
                <div key={metric.label} className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[var(--oc-muted)]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="text-[13px] font-medium">{metric.label}</span>
                  </div>
                  <p className={`mt-0.5 font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)] ${index < 4 ? 'text-[26px]' : 'text-[19px]'}`}>{metric.value}</p>
                </div>
              )
            })}
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-5">
              <ActivityStreamsSection view={detail.detail} hoverIndex={hoverIndex} onHover={setHoverIndex} highlight={highlight} />
              <ClimbsCard
                climbs={detail.climbs ?? []}
                selected={highlight}
                onSelect={setHighlight}
                passages={passages?.segments}
                onOpenActivity={onNavigate}
              />
              <RoutePassagesCard route={passages?.route ?? null} onOpen={onNavigate} />
              <BestEffortsCard efforts={detail.best_efforts} selected={highlight} onSelect={setHighlight} />
              {!detail.detail?.available && (
                <MissingDetailNotice
                  activityId={detail.id}
                  provider={detail.provider}
                  onImported={() => setReloadKey(key => key + 1)}
                />
              )}
            </div>
            <aside className="space-y-5">
              <LinkedRaceCard race={detail.race} />
              <AthleteFeelCard feel={feel} />
              <CoachAnalysisCard analysis={detail.coach_analysis} />
              <LinkedSessionCard session={detail.training_session} />
              <FuelCard target={{ activityId: detail.id }} className={CARD} />
              <ActivityWeatherCard activityId={detail.id} />
              <ActivityEquipmentCard key={detail.id} activityId={detail.id} equipment={detail.equipment} />
              {(built.effort.aerobic || built.effort.anaerobic || built.effort.focus || watchEffort || built.effort.movingPace) && (
                <section className={CARD} aria-label="Bilan de la montre">
                  <h2 className={CARD_TITLE}>Bilan de la montre</h2>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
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
