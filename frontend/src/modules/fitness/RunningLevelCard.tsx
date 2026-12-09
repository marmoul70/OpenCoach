/**
 * « Niveau de course à pied », à la manière de l'application COROS :
 * jauge du niveau COROS, puis les zones endurance / seuil / vitesse /
 * sprint (allures calées sur l'allure seuil COROS) avec le temps passé
 * dans chacune sur 4 semaines. COROS ne transmet pas les sous-niveaux.
 */

import type { CorosPaceZone } from '../../core/integrations/coros'
import { formatPaceRange, formatZoneTime, gaugeArc } from './runningLevel'

const SIZE = 220
const RADIUS = 88
const STROKE = 12
// Arc de 240° ouvert vers le bas, découpé en 5 segments comme sur la montre.
const START = 150
const SWEEP = 240
const SEGMENTS = 5
const GAP = 3

export function RunningLevelCard({ level, zones }: { level: number; zones: CorosPaceZone[] }) {
  const ratio = Math.max(0, Math.min(1, level / 100))
  const center = SIZE / 2
  const segment = SWEEP / SEGMENTS
  const needle = START + SWEEP * ratio
  const needleRad = (needle * Math.PI) / 180
  const maxShare = Math.max(...zones.map(zone => zone.share_28_days), 0.0001)

  return (
    <section
      aria-label="Niveau de course à pied"
      className="mt-3 rounded-2xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5"
    >
      <p className="text-[15px] font-bold text-[var(--oc-text)]">Niveau de course à pied</p>

      <div className="relative mx-auto mt-1 w-[220px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE * 0.78}`} className="block w-full" role="img" aria-label={`Niveau ${level} sur 100`}>
          {Array.from({ length: SEGMENTS }, (_, index) => {
            const from = START + index * segment + GAP / 2
            const to = START + (index + 1) * segment - GAP / 2
            const filledTo = Math.min(to, needle)
            return (
              <g key={index}>
                <path d={gaugeArc(center, center, RADIUS, from, to)} fill="none" stroke="var(--oc-surface-muted)" strokeWidth={STROKE} strokeLinecap="butt" />
                {filledTo > from && (
                  <path
                    d={gaugeArc(center, center, RADIUS, from, filledTo)}
                    fill="none"
                    stroke="var(--oc-accent)"
                    strokeOpacity={0.45 + 0.55 * ((index + 1) / SEGMENTS)}
                    strokeWidth={STROKE}
                    strokeLinecap="butt"
                  />
                )}
              </g>
            )
          })}
          <line
            x1={center + Math.cos(needleRad) * (RADIUS - 24)}
            y1={center + Math.sin(needleRad) * (RADIUS - 24)}
            x2={center + Math.cos(needleRad) * (RADIUS - 10)}
            y2={center + Math.sin(needleRad) * (RADIUS - 10)}
            stroke="var(--oc-text)"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </svg>
        <p className="absolute inset-x-0 top-[38%] text-center text-[44px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--oc-text)]">
          {level}
        </p>
      </div>

      {zones.length > 0 && (
        <>
          <ul className="mt-1 space-y-3">
            {zones.map(zone => (
              <li key={zone.key} className="grid grid-cols-[minmax(0,7.5rem)_1fr_4.5rem] items-center gap-3">
                <div>
                  <p className="text-[15px] font-semibold text-[var(--oc-text)]">{zone.label}</p>
                  <p className="text-[13px] tabular-nums text-[var(--oc-muted)]">{formatPaceRange(zone)}</p>
                </div>
                <div className="flex h-1.5 gap-[2px]" aria-hidden="true">
                  {[0, 1, 2, 3].map(part => {
                    const fill = Math.max(0, Math.min(1, (zone.share_28_days / maxShare) * 4 - part))
                    return (
                      <span key={part} className="relative flex-1 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]">
                        <span className="absolute inset-y-0 left-0 bg-[var(--oc-accent)]" style={{ width: `${fill * 100}%` }} />
                      </span>
                    )
                  })}
                </div>
                <p className="text-right text-[13px] font-semibold tabular-nums text-[var(--oc-text-secondary)]">
                  {formatZoneTime(zone.seconds_28_days)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-[var(--oc-muted)]">
            Allures calées sur ton allure seuil COROS ; barres : temps de course dans chaque allure sur 4 semaines.
          </p>
        </>
      )}
    </section>
  )
}
