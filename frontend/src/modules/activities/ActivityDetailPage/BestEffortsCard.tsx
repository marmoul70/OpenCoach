import type { ActivityBestEfforts } from '../../../core/activities'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { formatClock, formatPace } from '../ActivityStreams/format'

import { CARD, CARD_TITLE } from './styles'

interface Props {
  efforts: ActivityBestEfforts | undefined
  selected: DistanceRange | null
  onSelect: (range: DistanceRange | null) => void
}

/** Meilleurs temps sur distances repères et meilleures puissances. */
export function BestEffortsCard({ efforts, selected, onSelect }: Props) {
  const distances = efforts?.distances ?? []
  const power = efforts?.power ?? []
  if (distances.length === 0 && power.length === 0) return null
  return (
    <section className={CARD} aria-label="Meilleurs efforts">
      <h2 className={CARD_TITLE}>Meilleurs efforts</h2>
      {distances.length > 0 && (
        <table className="mt-3 w-full text-xs tabular-nums">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-[0.06em] text-[var(--oc-muted-soft)]">
              <th className="py-1 pr-2 font-semibold">Distance</th>
              <th className="py-1 pr-2 font-semibold">Temps</th>
              <th className="py-1 pr-2 font-semibold">Allure</th>
              <th className="py-1 font-semibold">FC</th>
            </tr>
          </thead>
          <tbody>
            {distances.map(effort => {
              const range = { startMeters: effort.start_distance_m, endMeters: effort.start_distance_m + effort.distance_m }
              const active = selected?.startMeters === range.startMeters && selected.endMeters === range.endMeters
              return (
                <tr key={effort.label} className={`border-t border-[var(--oc-border)] text-[var(--oc-text-secondary)] ${active ? 'bg-amber-400/10' : ''}`}>
                  <td className="py-1.5 pr-2">
                    <button type="button" aria-pressed={active} onClick={() => onSelect(active ? null : range)} className="font-semibold underline decoration-dotted underline-offset-2" title="Voir sur la carte et les courbes">
                      {effort.label}
                    </button>
                  </td>
                  <td className="py-1.5 pr-2">{formatClock(effort.duration_seconds)}</td>
                  <td className="py-1.5 pr-2">{formatPace(effort.pace_seconds_per_km)}</td>
                  <td className="py-1.5">{effort.average_heart_rate ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {power.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--oc-muted-soft)]">Puissance maximale</h3>
          <dl className="mt-2 grid grid-cols-4 gap-2 text-xs tabular-nums">
            {power.map(effort => (
              <div key={effort.label} className="rounded-lg bg-amber-500/[0.07] px-2 py-1.5 text-center">
                <dt className="text-[10px] text-[var(--oc-muted-soft)]">{effort.label}</dt>
                <dd className="font-bold text-[var(--oc-text)]">{effort.watts} W</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  )
}
