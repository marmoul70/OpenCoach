/**
 * Course rejouée, dans le bilan d'une course : avance ou retard sur le plan au fil des kilomètres,
 * écart par terrain (montées, descentes, roulant) et temps arrêté à chaque ravito.
 */

import type { RaceDebrief } from '../raceDebriefApi'
import { formatPlanDuration } from '../racePlanApi'
import { TERRAIN_LABELS, gapCurve, gapDomain, gapText } from './raceReplay'

const WIDTH = 600
const HEIGHT = 180

function signed(minutes: number): string {
  if (Math.abs(minutes) < 1) return '='
  return `${minutes > 0 ? '+' : '−'}${formatPlanDuration(Math.abs(minutes))}`
}

function km(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

function GapChart({ debrief }: { debrief: RaceDebrief }) {
  const points = gapCurve(debrief.sections)
  const { low, high } = gapDomain(points)
  const first = points[0].km
  const last = points[points.length - 1].km
  const x = (value: number) => 8 + ((value - first) / Math.max(last - first, 0.1)) * (WIDTH - 16)
  // Avance en haut, retard en bas.
  const y = (delta: number) => ((delta - low) / (high - low)) * (HEIGHT - 16) + 8
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(point.km).toFixed(1)},${y(point.delta).toFixed(1)}`).join(' ')
  const end = points[points.length - 1]
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-[13px] font-bold text-[var(--oc-text)]">Ta course face au plan</h4>
        <span className={`text-[14px] font-bold ${end.delta >= 1 ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-accent)]'}`}>{gapText(end.delta)}</span>
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="mt-2 h-auto w-full" role="img" aria-label={`Écart au plan au fil des kilomètres : ${gapText(end.delta)} à l’arrivée`}>
        <line x1="0" x2={WIDTH} y1={y(0)} y2={y(0)} stroke="var(--oc-text-secondary)" strokeWidth="1.5" strokeDasharray="6 6" />
        <path d={line} fill="none" stroke="var(--oc-accent)" strokeWidth="3" strokeLinejoin="round" />
        {points.slice(1).map(point => (
          <circle key={point.km} cx={x(point.km)} cy={y(point.delta)} r="6" fill="var(--oc-accent)" stroke="var(--oc-surface)" strokeWidth="3">
            <title>{`km ${km(point.km)} : ${gapText(point.delta)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-[13px] tabular-nums text-[var(--oc-muted)]">
        <span>km {km(first)}</span>
        <span>km {km(last)}</span>
      </div>
      <p className="mt-1 text-[13px] text-[var(--oc-muted)]">Pointillés : le plan. Au-dessus, tu étais en avance ; en dessous, en retard.</p>
    </div>
  )
}

export function RaceReplay({ debrief }: { debrief: RaceDebrief }) {
  const terrain = debrief.terrain ?? []
  const stops = debrief.aid_stops ?? []
  if (debrief.sections.length < 2 && !stops.length) return null
  return (
    <div className="space-y-4">
      {debrief.sections.length >= 2 && <GapChart debrief={debrief} />}
      {terrain.length > 0 && (
        <div>
          <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">Par terrain</h4>
          <div className="grid grid-cols-3 gap-2">
            {terrain.map(item => (
              <div key={item.kind} className="rounded-[12px] bg-[var(--oc-surface-muted)] p-2.5">
                <span className="block text-[13px] text-[var(--oc-muted)]">{TERRAIN_LABELS[item.kind] ?? item.kind}</span>
                <span className={`block text-[16px] font-bold tabular-nums ${item.delta_minutes >= 1 ? 'text-[var(--oc-warning)]' : item.delta_minutes <= -1 ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>
                  {signed(item.delta_minutes)}
                </span>
                <span className="block text-[13px] text-[var(--oc-muted)]">sur {formatPlanDuration(item.planned_minutes)} prévues</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {stops.length > 0 && (
        <div>
          <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">Arrêts aux ravitos</h4>
          <ul className="divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)]">
            {stops.map(stop => (
              <li key={`${stop.name}-${stop.km}`} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{stop.name}</span>
                  <span className="block text-[13px] text-[var(--oc-muted)]">km {stop.km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</span>
                </span>
                <span className="shrink-0 text-[14px] font-bold tabular-nums text-[var(--oc-text)]">{formatPlanDuration(stop.minutes)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
