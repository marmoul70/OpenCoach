/**
 * Éléments de l'onglet Forme (OpenCoach Allure, lot 6) : tuile d'un
 * indicateur avec sa courbe, et carte du ressenti du jour.
 */

import {
  ChevronRight,
  Heart,
  MessageCircleHeart,
  Star,
} from 'lucide-react'

import {
  useCallback,
  useEffect,
  useId,
  useState,
} from 'react'

import { areaPath, smoothPath, usualRange } from '../../components/charts/paths'

import {
  checkInStatus,
  fetchTodayCheckIn,
  type DailyCheckInState,
} from '../../core/checkin'

import type {
  WellnessTrendPoint,
} from '../../core/wellness'


/** Courbe lissée, plage habituelle en fond, dernier point marqué. */
export function Sparkline({
  points,
  color = 'var(--oc-accent)',
}: {
  points: WellnessTrendPoint[]
  color?: string
}) {
  const gradientId = `spark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  if (points.length < 2) {
    return <div className="h-12" aria-hidden="true" />
  }

  const values = points.map((point) => point.value)
  const range = usualRange(values)
  const min = Math.min(...values, ...(range ?? []))
  const max = Math.max(...values, ...(range ?? []))
  const span = max - min || 1
  const y = (value: number) => 42 - ((value - min) / span) * 36
  const step = 100 / (points.length - 1)
  const line = values.map((value, index) => [index * step, y(value)] as const)
  const last = line[line.length - 1]

  return (
    <span className="relative block h-12" aria-hidden="true">
      <svg viewBox="0 0 100 48" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.18" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {range && (
          <rect x="0" y={y(range[1])} width="100" height={Math.max(1, y(range[0]) - y(range[1]))} rx="2" fill="var(--oc-surface-muted)" />
        )}
        <path d={areaPath(line, 48)} fill={`url(#${gradientId})`} />
        <path d={smoothPath(line)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--oc-surface)]"
        style={{ left: `${last[0]}%`, top: `${(last[1] / 48) * 100}%`, background: color }}
      />
    </span>
  )
}


export function MetricTrendTile({
  label,
  value,
  detail,
  chip,
  points,
  color,
  onOpen,
}: {
  label: string
  value: string
  detail: string
  /** Écart du jour à la moyenne de la période, en pastille. */
  chip?: string | null
  points: WellnessTrendPoint[]
  color?: string
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-w-0 flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]"
    >
      <span className="flex flex-col items-start gap-1">
        <span className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</span>
        {chip && (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
            {chip}
          </span>
        )}
      </span>
      <span className="mt-0.5 text-[26px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
        {value}
      </span>
      <span className="text-[13px] text-[var(--oc-muted)]">{detail}</span>
      <span className="mt-3 block">
        <Sparkline points={points} color={color} />
      </span>
    </button>
  )
}


const TONES = {
  muted: 'text-[var(--oc-muted)]',
  warning: 'text-[var(--oc-warning)]',
  success: 'text-[var(--oc-success)]',
}


export function CheckInCard({
  onOpen,
}: {
  onOpen: () => void
}) {
  const [state, setState] = useState<DailyCheckInState | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      setState(await fetchTodayCheckIn())
    } catch {
      setState(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    window.addEventListener('opencoach:daily-checkin-updated', load)
    return () => window.removeEventListener('opencoach:daily-checkin-updated', load)
  }, [load])

  const status = checkInStatus(state)
  const checkin = state?.checkin

  return (
    <section
      aria-label="Ressenti du jour"
      className="flex h-full flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5"
    >
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--oc-muted)]">
        <MessageCircleHeart className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        Ressenti du jour
      </div>

      <p className={`mt-2 text-[24px] font-extrabold tracking-[-0.03em] ${loading ? 'text-[var(--oc-muted)]' : TONES[status.tone]}`}>
        {loading ? '…' : status.label}
      </p>

      {checkin && (
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-[13px] text-[var(--oc-muted)]">Énergie</dt>
            <dd className="flex items-center gap-1.5 text-[19px] font-bold tabular-nums text-[var(--oc-text)]">
              {checkin.energy_rating}
              <Heart className="h-5 w-5 fill-rose-300 text-rose-300 dark:fill-rose-400/80 dark:text-rose-400/80" aria-hidden="true" />
              <span className="sr-only">sur 5</span>
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-[var(--oc-muted)]">Bien-être</dt>
            <dd className="flex items-center gap-1.5 text-[19px] font-bold tabular-nums text-[var(--oc-text)]">
              {checkin.pain_wellness_rating}
              <Star className="h-5 w-5 fill-[var(--oc-accent)] text-[var(--oc-accent)]" aria-hidden="true" />
              <span className="sr-only">sur 5</span>
            </dd>
          </div>
        </dl>
      )}

      {!checkin && !loading && (
        <p className="mt-2 text-[14px] text-[var(--oc-muted)]">
          Dis au coach comment tu te sens : si ça ne va pas, tu pourras changer ta séance.
        </p>
      )}

      <button
        type="button"
        onClick={onOpen}
        className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[14px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
      >
        {checkin ? 'Modifier mon ressenti' : 'Renseigner mon ressenti'}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  )
}
