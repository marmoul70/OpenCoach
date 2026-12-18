import { DetailRow } from '../../../components/ui/DetailPanel'
import type {
  ActivityLap,
  ActivityStreamsView,
  HeartRateZoneTime,
} from '../../../core/activities'

import { ActivityCharts } from '../ActivityCharts/ActivityCharts'
import type { DistanceRange } from '../ActivityCharts/lanes'

import {
  formatClock,
  formatDistanceKm,
  formatPace,
  paceFromSpeed,
} from './format'

const ZONE_COLORS: Record<string, string> = {
  Z1: 'bg-[var(--oc-zone-1)]',
  Z2: 'bg-[var(--oc-zone-2)]',
  Z3: 'bg-[var(--oc-zone-3)]',
  Z4: 'bg-[var(--oc-zone-4)]',
  Z5: 'bg-[var(--oc-zone-5)]',
}

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5'
const TITLE = 'text-[15px] font-bold text-[var(--oc-text)]'

export function HeartRateZones({ zones }: { zones: HeartRateZoneTime[] }) {
  const total = zones.reduce((sum, zone) => sum + zone.seconds, 0)
  return (
    <section className={CARD} aria-label="Temps par zone cardiaque">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className={TITLE}>Temps par zone FC</h4>
        {total > 0 && <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{formatClock(total)}</span>}
      </div>
      {/* Segments séparés et arrondis ; une zone minuscule garde une largeur lisible. */}
      <div className="mt-3 flex h-3 gap-[3px]">
        {zones.filter(zone => zone.percent > 0).map(zone => (
          <span
            key={zone.zone}
            className={`min-w-[6px] rounded-full ${ZONE_COLORS[zone.zone] ?? 'bg-slate-400'}`}
            style={{ flexGrow: zone.percent, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="mt-3 space-y-1.5 text-[13px]">
        {zones.map(zone => (
          <li key={zone.zone} className={`flex items-center gap-2 ${zone.seconds > 0 ? '' : 'opacity-45'}`}>
            <span className={`h-2 w-2 shrink-0 rounded-full ${ZONE_COLORS[zone.zone] ?? 'bg-slate-400'}`} />
            <span className="w-7 font-semibold text-[var(--oc-text-secondary)]">{zone.zone}</span>
            <span className="flex-1 text-[var(--oc-muted-soft)]">
              {zone.min_bpm != null ? `${zone.min_bpm}–${zone.max_bpm} bpm` : `≤ ${zone.max_bpm} bpm`}
            </span>
            <span className="tabular-nums text-[var(--oc-text-secondary)]">{formatClock(zone.seconds)}</span>
            <span className="w-12 text-right font-semibold tabular-nums text-[var(--oc-text)]">{zone.percent.toLocaleString('fr-FR')} %</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const FIRST_LAPS = 10

export function LapRows({ laps }: { laps: ActivityLap[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-left text-[13px] text-[var(--oc-muted-soft)]">
            <th className="py-1 pr-2 font-semibold">Tour</th>
            <th className="py-1 pr-2 font-semibold">Dist.</th>
            <th className="py-1 pr-2 font-semibold">Temps</th>
            <th className="py-1 pr-2 font-semibold">Allure</th>
            <th className="py-1 pr-2 font-semibold">FC</th>
            <th className="py-1 font-semibold">D+</th>
          </tr>
        </thead>
        <tbody>
          {laps.map((lap, index) => (
            <tr key={`${lap.label ?? 'tour'}-${index}`} className="border-t border-[var(--oc-border)] text-[var(--oc-text-secondary)]">
              <td className="py-1.5 pr-2 font-semibold">{index + 1}</td>
              <td className="py-1.5 pr-2">{formatDistanceKm(lap.distance_m)}</td>
              <td className="py-1.5 pr-2">{formatClock(lap.moving_time_seconds ?? lap.elapsed_time_seconds)}</td>
              <td className="py-1.5 pr-2">{formatPace(paceFromSpeed(lap.average_speed_mps))}</td>
              <td className="py-1.5 pr-2">{lap.average_heart_rate != null ? Math.round(lap.average_heart_rate) : '—'}</td>
              <td className="py-1.5">{lap.elevation_gain_m != null ? `${Math.round(lap.elevation_gain_m)} m` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LapsTable({ laps }: { laps: ActivityLap[] }) {
  return (
    <section className={CARD} aria-label="Tours">
      <h4 className={TITLE}>Tours</h4>
      <div className="mt-3"><LapRows laps={laps.slice(0, FIRST_LAPS)} /></div>
      {laps.length > FIRST_LAPS && (
        <DetailRow label={`Tout voir (${laps.length} tours)`} eyebrow="Ta sortie" title="Tours" className="mt-3">
          <div className={CARD}><LapRows laps={laps} /></div>
        </DetailRow>
      )}
    </section>
  )
}

interface Props {
  view: ActivityStreamsView | null | undefined
  hoverIndex?: number | null
  onHover?: (index: number | null) => void
  highlight?: DistanceRange | null
  /** Parties affichées ; toutes par défaut. */
  parts?: ('chart' | 'zones' | 'laps')[]
}

export function ActivityStreamsSection({ view, hoverIndex, onHover, highlight, parts = ['chart', 'zones', 'laps'] }: Props) {
  if (!view?.available) return null
  const hasZones = parts.includes('zones') && view.heart_rate_zones.length > 0
  const hasChart = parts.includes('chart') && view.chart.length > 1
  const hasLaps = parts.includes('laps') && view.laps.length > 1
  if (!hasZones && !hasChart && !hasLaps) return null
  return (
    <div className="space-y-4">
      {hasChart && <ActivityCharts points={view.chart} hoverIndex={hoverIndex} onHover={onHover} highlight={highlight} />}
      {hasZones && <HeartRateZones zones={view.heart_rate_zones} />}
      {hasLaps && <LapsTable laps={view.laps} />}
    </div>
  )
}
