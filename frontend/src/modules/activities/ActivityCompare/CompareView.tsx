/** Les deux sorties côte à côte : phrase du coach, chiffres, courbes, montées et descentes communes. */

import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

import { formatPace } from '../ActivityStreams/format'
import type { Comparison, CompareCard } from './compareApi'
import { CompareChart } from './CompareChart'
import { hasSeries, shortDuration, signedGap, smooth } from './compareMath'

function day(value: string): string {
  const [year, month, date] = value.split('-').map(Number)
  return new Date(year, month - 1, date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

const ROWS: { label: string, value: (card: CompareCard) => string }[] = [
  { label: 'Distance', value: card => card.distance_km == null ? '—' : `${card.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km` },
  { label: 'Temps', value: card => card.moving_seconds == null ? '—' : shortDuration(card.moving_seconds) },
  { label: 'Allure', value: card => formatPace(card.pace_s_per_km) },
  { label: 'D+', value: card => card.elevation_gain_m == null ? '—' : `${card.elevation_gain_m.toLocaleString('fr-FR')} m` },
  { label: 'Cœur moyen', value: card => card.average_heart_rate == null ? '—' : `${card.average_heart_rate} bpm` },
  { label: 'Cadence', value: card => card.average_cadence == null ? '—' : `${card.average_cadence} pas/min` },
]

export function CompareView({ comparison, onOpenOther }: { comparison: Comparison, onOpenOther: () => void }) {
  const { a, b, points, segments } = comparison
  const labelA = `Cette sortie · ${day(a.date)}`
  const labelB = day(b.date)
  const km = points.map(point => point.km)
  const gap = points.map(point => point.gap_s)
  const showGap = comparison.same_route && gap.some(value => value != null)

  return (
    <div className="space-y-5">
      <p className="rounded-[12px] bg-[var(--oc-accent-soft)] p-3 text-[14px] leading-[1.55] text-[var(--oc-text)]">{comparison.summary}</p>

      <table className="w-full table-fixed text-[14px]">
        <thead>
          <tr className="text-left text-[13px] text-[var(--oc-muted)]">
            <th className="w-[30%] pb-2 font-semibold" scope="col"><span className="sr-only">Mesure</span></th>
            <th className="pb-2 font-semibold" scope="col">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-chart-1)]" aria-hidden /><span className="truncate">Cette sortie</span></span>
            </th>
            <th className="pb-2 font-semibold" scope="col">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-chart-2)]" aria-hidden /><span className="truncate">{labelB}</span></span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--oc-border)] border-t border-[var(--oc-border)]">
          {ROWS.map(row => (
            <tr key={row.label}>
              <th scope="row" className="py-2 text-left text-[13px] font-medium text-[var(--oc-muted)]">{row.label}</th>
              <td className="py-2 font-semibold tabular-nums text-[var(--oc-text)]">{row.value(a)}</td>
              <td className="py-2 font-semibold tabular-nums text-[var(--oc-text)]">{row.value(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {showGap && (
        <CompareChart
          title="Avance ou retard au fil des km"
          km={km}
          a={gap}
          format={value => Math.abs(value) < 1 ? 'à égalité' : `${value > 0 ? 'en avance de' : 'en retard de'} ${shortDuration(value)}`}
          minSpan={20}
          zero
          labels={['Cette sortie face à l’autre (au-dessus : en avance)']}
        />
      )}
      {hasSeries(points, 'pace') && (
        <CompareChart
          title="Allure"
          km={km}
          a={smooth(points.map(point => point.pace_a))}
          b={smooth(points.map(point => point.pace_b))}
          format={value => formatPace(value)}
          invert
          minSpan={30}
          labels={[labelA, labelB]}
        />
      )}
      {hasSeries(points, 'hr') && (
        <CompareChart
          title="Fréquence cardiaque"
          km={km}
          a={smooth(points.map(point => point.hr_a), 1)}
          b={smooth(points.map(point => point.hr_b), 1)}
          format={value => `${Math.round(value)} bpm`}
          minSpan={10}
          labels={[labelA, labelB]}
        />
      )}
      {points.length === 0 && (
        <p className="text-[13px] text-[var(--oc-muted)]">Pas de détail de la montre pour l’une des deux sorties : seuls les chiffres se comparent.</p>
      )}

      {segments.length > 0 && (
        <div>
          <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">Montées et descentes communes</h4>
          <ul className="divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)]">
            {segments.map(segment => {
              const Icon = segment.kind === 'climb' ? ArrowUpRight : ArrowDownRight
              const faster = segment.seconds_a < segment.seconds_b - 1
              const slower = segment.seconds_a > segment.seconds_b + 1
              return (
                <li key={`${segment.start_km}-${segment.kind}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5">
                  <Icon className="h-4 w-4 text-[var(--oc-muted)]" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-[var(--oc-text)]">
                      {segment.kind === 'climb' ? 'Montée' : 'Descente'} · km {segment.start_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
                      {segment.elevation_m ? ` · ${segment.elevation_m} m` : ''}
                    </span>
                    <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{shortDuration(segment.seconds_a)} contre {shortDuration(segment.seconds_b)}</span>
                  </span>
                  <span className={`text-[14px] font-bold tabular-nums ${faster ? 'text-[var(--oc-accent)]' : slower ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-muted)]'}`}>
                    {signedGap(segment.seconds_a, segment.seconds_b)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <button type="button" onClick={onOpenOther} className="w-full rounded-full border border-[var(--oc-border-strong)] px-4 py-2.5 text-[14px] font-semibold text-[var(--oc-text)]">
        Ouvrir la sortie du {labelB}
      </button>
    </div>
  )
}
