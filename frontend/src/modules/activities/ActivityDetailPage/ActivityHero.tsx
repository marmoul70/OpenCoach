/**
 * En-tête d'une sortie : carte nuit avec la date, le nom, le sport, les quatre
 * chiffres clés en grand, les autres sur une ligne et le relief de la sortie
 * en fond. Sur téléphone, le verdict du coach y est rappelé (une touche ouvre
 * l'analyse complète).
 */

import { ChevronRight, MessageSquareText } from 'lucide-react'
import { useMemo } from 'react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { areaPath, smoothPath, type Point } from '../../../components/charts/paths'
import type { ActivityDetailResponse } from '../../../core/activities'

import type { ActivityMetric } from './activityMetrics'
import { heroFigures, splitWords } from './heroFigures'
import { MarkRaceButton } from './MarkRaceButton'
import { RecordLines } from './RecordLines'
import { RenameActivity } from './RenameActivity'
import { SportPicker } from './SportPicker'

const W = 400
const H = 100

function Relief({ profile }: { profile: number[] }) {
  const paths = useMemo(() => {
    if (profile.length < 2) return null
    const step = Math.max(1, Math.floor(profile.length / 120))
    const values = profile.filter((_, index) => index % step === 0)
    const low = Math.min(...values)
    const high = Math.max(...values)
    // Une sortie à plat garde un relief discret, sans tout écraser en bas.
    const span = Math.max(high - low, 20)
    const points: Point[] = values.map((value, index) => [index / (values.length - 1) * W, H - 8 - (value - low) / span * (H - 20)])
    return { line: smoothPath(points), area: areaPath(points, H) }
  }, [profile])
  if (!paths) return null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[70px] w-full lg:h-[90px]" aria-hidden="true">
      <defs>
        <linearGradient id="activity-hero-relief" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b83ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#5b83ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={paths.area} fill="url(#activity-hero-relief)" />
      <path d={paths.line} fill="none" stroke="#8fa8ff" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function ActivityHero({ detail, metrics, altitudeProfile, altitudeRange, onSportChange, onRename, onRaceSaved, onOpenCoach }: {
  detail: ActivityDetailResponse
  metrics: ActivityMetric[]
  altitudeProfile: number[]
  altitudeRange: string | null
  onSportChange: (sportType: string) => void
  onRename: (name: string) => void
  onRaceSaved: () => void
  /** Donné sur téléphone seulement : le verdict du coach ouvre l'analyse. */
  onOpenCoach?: () => void
}) {
  const { main, others } = heroFigures(metrics)
  const watch = detail.equipment?.watch ?? detail.device_name
  const hasRelief = altitudeProfile.length > 1
  const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(detail.start_at_local ?? detail.start_at))
  const time = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' }).format(new Date(detail.start_at_local ?? detail.start_at)).replace(':', ' h ')

  return (
    <section
      aria-label="Chiffres clés"
      className={`oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] px-5 pt-5 text-white ring-1 ring-white/5 lg:px-7 lg:pt-6 ${hasRelief ? 'pb-[84px] lg:pb-[104px]' : 'pb-5 lg:pb-6'}`}
    >
      {hasRelief ? <Relief profile={altitudeProfile} /> : <NightWatermark motif="trace" />}
      <div className="relative">
        <p className="text-[13px] text-[var(--oc-night-text-3)] first-letter:uppercase">{date} · {time}</p>
        <h1 className="mt-1 break-words text-[28px] font-extrabold leading-[1.08] tracking-[-0.04em] lg:text-[38px]">
          {detail.name}
          <RenameActivity key={detail.id} activityId={detail.id} name={detail.name} onRenamed={onRename} />
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] font-semibold">
          <SportPicker activityId={detail.id} sportType={detail.sport_type} onChange={onSportChange} tone="night" />
          {watch && <span className="rounded-full bg-white/10 px-3 py-1 text-[var(--oc-night-text-2)] ring-1 ring-white/10">{watch}</span>}
          <MarkRaceButton key={detail.id} detail={detail} onSaved={onRaceSaved} tone="night" />
        </div>
        <RecordLines activityId={detail.id} />

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
          {main.map(figure => (
            <div key={figure.label} className="min-w-0">
              <dt className="text-[13px] text-[var(--oc-night-text-4)]">{figure.label}</dt>
              <dd className="text-[27px] font-extrabold leading-tight tracking-[-0.04em] tabular-nums lg:text-[34px]">
                {splitWords(figure.value).map((part, index) => (part.word
                  ? <span key={index} className="mx-0.5 text-[14px] font-semibold tracking-normal text-[var(--oc-night-text-3)] lg:text-[16px]">{part.text}</span>
                  : <span key={index}>{part.text}</span>))}
                {figure.unit && <span className="ml-1 text-[14px] font-semibold tracking-normal text-[var(--oc-night-text-3)] lg:text-[16px]">{figure.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
        {others.length > 0 && (
          <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {others.map(metric => (
              <div key={metric.label} className="flex gap-1">
                <dt className="text-[var(--oc-night-text-4)]">{metric.label}</dt>
                <dd className="font-bold tabular-nums">{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {onOpenCoach && detail.coach_analysis && (
          <button
            type="button"
            onClick={onOpenCoach}
            className="mt-4 flex w-full items-center gap-3 rounded-[14px] border border-white/12 bg-white/[0.08] p-3 text-left transition hover:bg-white/[0.12]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--oc-night-accent)]/20 text-[var(--oc-night-accent)]">
              <MessageSquareText className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[var(--oc-night-text-4)]">Le coach</span>
              <span className="block text-[15px] font-bold leading-snug">{detail.coach_analysis.summary}</span>
            </span>
            <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[var(--oc-night-accent)]" aria-hidden="true" />
          </button>
        )}
      </div>
      {hasRelief && altitudeRange && (
        <p className="absolute bottom-2.5 right-4 rounded-full bg-[rgba(20,26,43,0.85)] px-2 py-0.5 text-[13px] text-[var(--oc-night-text-4)] sm:right-6 lg:right-7">Altitude {altitudeRange}</p>
      )}
    </section>
  )
}
