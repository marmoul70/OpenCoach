/**
 * Meilleurs temps de l'année en course à pied, avec la courbe de leur
 * progression mois par mois et la date du record. Un toucher ouvre la sortie.
 */

import { useEffect } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { smoothPath } from '../../components/charts/paths'
import { activityPath } from '../activities/activityRoute'
import { openPath } from './openPath'
import { fetchBestEfforts, formatEffort, type BestEfforts } from './statsApi'
import { SkeletonCard } from '../../components/feedback/Skeletons'
import { useRemembered } from '../../core/cache/remembered'

const RECENT_DAYS = 14

function when(day: string, now = new Date()): { text: string, recent: boolean } {
  const date = new Date(`${day}T12:00:00`)
  const days = Math.round((now.getTime() - date.getTime()) / 86_400_000)
  if (days <= 0) return { text: 'aujourd’hui', recent: true }
  if (days < RECENT_DAYS) return { text: `il y a ${days} j`, recent: true }
  return { text: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), recent: false }
}

/** Progression du meilleur temps (plus bas = mieux, dessiné plus haut). */
function Progress({ monthly }: { monthly: (number | null)[] }) {
  const known = monthly.map((value, index) => [index, value] as const).filter(([, value]) => value !== null) as [number, number][]
  if (known.length < 2) return <span className="w-16 shrink-0" />
  const values = known.map(([, value]) => value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const first = known[0][0]
  const span = Math.max(1, known[known.length - 1][0] - first)
  const points = known.map(([index, value]) => [((index - first) / span) * 60 + 2, 4 + ((value - low) / (high - low || 1)) * 16] as const)
  const last = points[points.length - 1]
  return (
    <svg viewBox="0 0 64 24" className="h-6 w-16 shrink-0" aria-hidden="true">
      <path d={smoothPath(points)} fill="none" stroke="var(--oc-night-accent)" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill="var(--oc-night-accent)" />
    </svg>
  )
}

export function BestEffortsCard() {
  const [data, setData] = useRemembered<BestEfforts | null | undefined>('best-efforts', undefined)

  useEffect(() => {
    let cancelled = false
    fetchBestEfforts()
      .then(value => { if (!cancelled) setData(value) })
      .catch(() => { if (!cancelled) setData(null) })
    return () => { cancelled = true }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={5} />
  if (!data || data.efforts.length === 0) return null

  return (
    <section aria-label="Meilleurs temps" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6">
      <NightWatermark motif="progress" />
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-white">Tes meilleurs temps {data.year}</h2>
        <span className="text-[13px] text-[var(--oc-night-text-4)]">date du record</span>
      </div>
      <ul className="mt-2 divide-y divide-white/10">
        {data.efforts.map(effort => {
          const date = when(effort.day)
          return (
            <li key={effort.label}>
              <button
                type="button"
                onClick={() => openPath(activityPath({ provider: effort.provider, providerActivityId: effort.provider_activity_id }))}
                className="flex w-full items-center gap-3 py-2.5 text-left"
              >
                <span className="w-16 shrink-0 text-[14px] text-[var(--oc-night-text-3)]">{effort.label}</span>
                <span className="w-[5.5rem] shrink-0 text-[18px] font-bold tabular-nums tracking-[-0.01em] text-white">
                  {formatEffort(effort.duration_seconds)}
                </span>
                <Progress monthly={effort.monthly} />
                <span className={`ml-auto text-right text-[13px] ${date.recent ? 'font-semibold text-[var(--oc-night-accent)]' : 'text-[var(--oc-night-text-4)]'}`}>
                  {date.text}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[13px] text-[var(--oc-night-text-4)]">Meilleur passage sur chaque distance, pris dans tes sorties de course à pied de l’année.</p>
    </section>
  )
}
