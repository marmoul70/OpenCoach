import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { fetchActivityDetail, type ActivityDetailResponse } from '../../../core/activities'
import { fetchActivityPassages, type ActivityPassages } from '../../../core/activities/passagesApi'
import { useIsDesktop } from '../../../core/layout/useIsDesktop'
import type { ActivityRef } from '../activityRoute'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { ActivityMap } from '../ActivityMap/ActivityMap'
import { ActivityStreamsSection, HeartRateZones } from '../ActivityStreams/ActivityStreamsSection'

import { ActivityHero } from './ActivityHero'
import { ActivityTiles, HighlightBar } from './ActivityTiles'
import { buildActivityMetrics } from './activityMetrics'
import { AroundCard } from './AroundCard'
import { CoachAnalysisCard } from './CoachAnalysisCard'
import { ExportGpxButton } from './ExportGpxButton'
import { heroFigures } from './heroFigures'
import { reliefLine } from './activityShare'
import { ShareActivityButton } from './ShareActivityButton'
import { CompareButton } from '../ActivityCompare/CompareButton'
import { LinkedRaceCard } from './LinkedRaceCard'
import { LinkedSessionCard } from './LinkedSessionCard'
import { MissingDetailNotice } from './MissingDetailNotice'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonTiles } from '../../../components/feedback/Skeletons'

interface Props {
  activity: ActivityRef
  onBack: () => void
  onNavigate: (activity: ActivityRef) => void
}

/** « Samedi 14 mars 2027 · 9 h 30 » : la ligne sous le nom de l'image à partager. */
function shareDate(value: string): string {
  const moment = new Date(value)
  const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(moment)
  const time = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' }).format(moment).replace(':', ' h ')
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time}`
}

export function ActivityDetailPage({ activity, onBack, onNavigate }: Props) {
  const [detail, setDetail] = useState<ActivityDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [highlight, setHighlight] = useState<DistanceRange | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [coachOpen, setCoachOpen] = useState(false)
  const isDesktop = useIsDesktop()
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
  // Vrai profil de la sortie pour le relief de l'en-tête.
  const chartPoints = detail?.detail?.chart
  const altitudeProfile = useMemo(
    () => (chartPoints ?? []).map(point => point.altitude_m).filter((value): value is number => value != null),
    [chartPoints],
  )
  const hoverPoint = hoverIndex != null ? chart[hoverIndex] ?? null : null
  const feel = detail?.athlete_feel ?? null
  const watchEffort = feel ? null : built?.effort.effort ?? null
  const altitudeRange = altitudeProfile.length > 1
    ? `${Math.round(Math.min(...altitudeProfile))}–${Math.round(Math.max(...altitudeProfile))} m`
    : null
  const zones = detail?.detail?.available ? detail.detail.heart_rate_zones : []
  const zonesCard = zones.length > 0 ? <HeartRateZones zones={zones} /> : null

  return (
    <div className="space-y-3 pb-10 lg:space-y-5">
      <nav className="flex items-center justify-between gap-2" aria-label="Navigation entre les sorties">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[15px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Activités
        </button>
        <div className="flex items-center gap-2">
          {!loading && detail && chart.some(point => point.latitude != null && point.longitude != null) && (
            <ExportGpxButton key={detail.id} activityId={detail.id} title={detail.name} />
          )}
          {/* Sans trace GPS, l'image n'aurait pas de carte : pas de bouton. */}
          {!loading && detail && built && chart.some(point => point.latitude != null && point.longitude != null) && (
            <ShareActivityButton
              key={`share-${detail.id}`}
              name={detail.name}
              subtitle={shareDate(detail.start_at_local ?? detail.start_at)}
              figures={heroFigures(built.metrics).main}
              chart={chart}
              extra={reliefLine(built.metrics)}
            />
          )}
          {!loading && detail && chart.length > 10 && (
            <CompareButton
              key={`compare-${detail.id}`}
              activityId={detail.id}
              onOpenActivity={card => onNavigate({ provider: card.provider, providerActivityId: card.provider_activity_id })}
            />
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

      {loading && (
        <SkeletonBlocks label="Chargement de la sortie…">
          <SkeletonHero block="h-16" />
          <SkeletonCard lines={0} className="h-56" />
          <SkeletonTiles count={4} className="grid-cols-2 lg:grid-cols-4" />
        </SkeletonBlocks>
      )}
      {error && <div className="rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-4 text-[14px] text-[var(--oc-danger)]">{error}</div>}

      {!loading && detail && built && (
        <>
          <ActivityHero
            detail={detail}
            metrics={built.metrics}
            altitudeProfile={altitudeProfile}
            altitudeRange={altitudeRange}
            onSportChange={sportType => setDetail(current => current && { ...current, sport_type: sportType })}
            onRename={name => setDetail(current => current && { ...current, name })}
            onRaceSaved={() => setReloadKey(key => key + 1)}
            onOpenCoach={isDesktop ? undefined : () => setCoachOpen(true)}
          />

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
            <div className="min-w-0 space-y-3 lg:space-y-5">
              {detail.detail?.available && (
                <div className="space-y-2.5">
                  <HighlightBar highlight={highlight} onClear={() => setHighlight(null)} />
                  <ActivityMap key={detail.id} chart={detail.detail.chart} zones={detail.detail.heart_rate_zones} hoverPoint={hoverPoint} highlight={highlight} showProfile={false} />
                </div>
              )}
              <ActivityStreamsSection view={detail.detail} hoverIndex={hoverIndex} onHover={setHoverIndex} highlight={highlight} parts={['chart']} />
              {!isDesktop && zonesCard}
              <ActivityTiles
                detail={detail}
                passages={passages}
                effort={built.effort}
                watchEffort={watchEffort}
                highlight={highlight}
                onHighlight={setHighlight}
                onNavigate={onNavigate}
              />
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
              {isDesktop && <CoachAnalysisCard analysis={detail.coach_analysis} />}
              <LinkedSessionCard session={detail.training_session} />
              {isDesktop && zonesCard}
              <AroundCard key={detail.id} detail={detail} />
            </aside>
          </div>

          {coachOpen && detail.coach_analysis && (
            <PagePanel eyebrow="Ta sortie" title="Analyse du coach" onClose={() => setCoachOpen(false)}>
              <CoachAnalysisCard analysis={detail.coach_analysis} />
            </PagePanel>
          )}
        </>
      )}
    </div>
  )
}
