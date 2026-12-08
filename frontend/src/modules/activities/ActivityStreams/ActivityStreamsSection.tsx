import type {
  ActivityChartPoint,
  ActivityLap,
  ActivityStreamsView,
  HeartRateZoneTime,
} from '../../../core/activities'

import {
  buildChartPaths,
  formatClock,
  formatDistanceKm,
  formatPace,
  paceFromSpeed,
} from './format'

const ZONE_COLORS: Record<string, string> = {
  Z1: 'bg-sky-400',
  Z2: 'bg-emerald-500',
  Z3: 'bg-amber-400',
  Z4: 'bg-orange-500',
  Z5: 'bg-red-500',
}

const CARD = 'rounded-xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 dark:border-[var(--oc-border)] dark:bg-[var(--oc-surface)]/[0.025]'
const TITLE = 'text-xs font-bold uppercase tracking-[0.1em] text-[var(--oc-muted)]'

function HeartRateZones({ zones }: { zones: HeartRateZoneTime[] }) {
  return (
    <section className={CARD} aria-label="Temps par zone cardiaque">
      <h4 className={TITLE}>Temps par zone FC</h4>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-[var(--oc-border)]">
        {zones.filter(zone => zone.percent > 0).map(zone => (
          <span key={zone.zone} className={ZONE_COLORS[zone.zone] ?? 'bg-slate-400'} style={{ width: `${zone.percent}%` }} />
        ))}
      </div>
      <ul className="mt-3 space-y-1.5 text-xs">
        {zones.map(zone => (
          <li key={zone.zone} className="flex items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${ZONE_COLORS[zone.zone] ?? 'bg-slate-400'}`} />
            <span className="w-7 font-semibold text-[var(--oc-text-secondary)]">{zone.zone}</span>
            <span className="flex-1 text-[var(--oc-muted-soft)]">
              {zone.min_bpm != null ? `${zone.min_bpm}–${zone.max_bpm} bpm` : `≤ ${zone.max_bpm} bpm`}
            </span>
            <span className="tabular-nums text-[var(--oc-text-secondary)]">{formatClock(zone.seconds)}</span>
            <span className="w-12 text-right tabular-nums text-[var(--oc-muted)]">{zone.percent.toLocaleString('fr-FR')} %</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const WIDTH = 320
const HEIGHT = 120

function ActivityChart({ points }: { points: ActivityChartPoint[] }) {
  const paths = buildChartPaths(points, WIDTH, HEIGHT)
  if (!paths.heartRate && !paths.pace) return null
  return (
    <section className={CARD} aria-label="Courbe fréquence cardiaque et allure">
      <div className="flex items-center justify-between">
        <h4 className={TITLE}>Courbe de la sortie</h4>
        <div className="flex gap-3 text-[10px] text-[var(--oc-muted)]">
          {paths.heartRate && <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-rose-500" />FC</span>}
          {paths.pace && <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-emerald-500" />Allure</span>}
        </div>
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="mt-3 h-32 w-full" preserveAspectRatio="none" role="img" aria-label="Fréquence cardiaque et allure au fil de la sortie">
        {paths.pace && <path d={paths.pace} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-emerald-500" data-series="pace" />}
        {paths.heartRate && <path d={paths.heartRate} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-rose-500" data-series="heart-rate" />}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-[var(--oc-muted-soft)]">
        <span>0:00</span>
        {paths.heartRateRange && <span className="text-rose-500">{Math.round(paths.heartRateRange[0])}–{Math.round(paths.heartRateRange[1])} bpm</span>}
        {paths.paceRange && <span className="text-emerald-600 dark:text-emerald-400">{formatPace(paths.paceRange[1])} → {formatPace(paths.paceRange[0])}</span>}
        <span>{formatClock(paths.duration)}</span>
      </div>
    </section>
  )
}

function LapsTable({ laps }: { laps: ActivityLap[] }) {
  return (
    <section className={CARD} aria-label="Tours">
      <h4 className={TITLE}>Tours</h4>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-[0.06em] text-[var(--oc-muted-soft)]">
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
    </section>
  )
}

export function ActivityStreamsSection({ view }: { view: ActivityStreamsView | null | undefined }) {
  if (!view?.available) return null
  const hasZones = view.heart_rate_zones.length > 0
  const hasChart = view.chart.length > 1
  const hasLaps = view.laps.length > 1
  if (!hasZones && !hasChart && !hasLaps) return null
  return (
    <div className="space-y-4">
      {hasChart && <ActivityChart points={view.chart} />}
      {hasZones && <HeartRateZones zones={view.heart_rate_zones} />}
      {hasLaps && <LapsTable laps={view.laps} />}
    </div>
  )
}
