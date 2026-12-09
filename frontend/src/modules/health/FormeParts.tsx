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
  useState,
} from 'react'

import {
  fetchTodayCheckIn,
  type DailyCheckInState,
} from '../../core/checkin'

import type {
  WellnessTrendPoint,
} from '../../core/wellness'


export function Sparkline({
  points,
  color = 'var(--oc-accent)',
}: {
  points: WellnessTrendPoint[]
  color?: string
}) {
  if (points.length < 2) {
    return <div className="h-10" aria-hidden="true" />
  }

  const values = points.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const step = 100 / (points.length - 1)
  const line = values
    .map((value, index) => `${(index * step).toFixed(1)},${(36 - ((value - min) / range) * 30).toFixed(1)}`)
    .join(' ')
  const [lastX, lastY] = line.split(' ').at(-1)!.split(',').map(Number)

  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-10 w-full overflow-visible" aria-hidden="true">
      <polygon points={`0,40 ${line} 100,40`} fill={color} opacity={0.12} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lastX} cy={lastY} r={2.2} fill={color} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}


export function MetricTrendTile({
  label,
  value,
  detail,
  points,
  color,
  onOpen,
}: {
  label: string
  value: string
  detail: string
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
      <span className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</span>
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


function checkInStatus(
  state: DailyCheckInState | null,
): { label: string, tone: 'muted' | 'warning' | 'success' } {
  if (!state) {
    return { label: 'Pas encore renseigné', tone: 'muted' }
  }

  if (state.adaptation?.awaiting_athlete_decision) {
    return { label: 'Décision à prendre', tone: 'warning' }
  }

  const { checkin } = state
  if (checkin.illness || checkin.unavailable || checkin.energy_rating <= 2 || checkin.pain_wellness_rating <= 2) {
    return { label: 'À surveiller', tone: 'warning' }
  }

  if (state.adaptation?.decision === 'accepted') {
    return { label: 'Séance adaptée', tone: 'success' }
  }

  return { label: 'Bon ressenti', tone: 'success' }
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
          Dis au coach comment tu te sens : il ajuste la séance si besoin.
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
