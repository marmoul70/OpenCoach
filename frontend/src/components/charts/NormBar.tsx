/**
 * Barre de repère : la piste couvre l'échelle, la bande claire montre
 * la plage où la mesure est habituelle, le trait montre la valeur du jour.
 */

export type NormTone = 'normal' | 'warning' | 'critical'

const MARK = {
  normal: 'var(--oc-accent)',
  warning: 'var(--oc-warning)',
  critical: 'var(--oc-danger)',
} as const

export interface NormScale {
  min: number
  max: number
  low: number
  high: number
}

export function NormBar({ scale, value, tone = 'normal' }: { scale: NormScale, value: number, tone?: NormTone }) {
  const span = scale.max - scale.min || 1
  const at = (v: number) => Math.max(0, Math.min(100, ((v - scale.min) / span) * 100))
  const low = at(scale.low)
  const high = at(scale.high)
  return (
    <span aria-hidden="true" className="relative block h-3.5">
      <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[var(--oc-border)]" />
      <span
        className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-[var(--oc-accent)] opacity-20"
        style={{ left: `${low}%`, width: `${Math.max(2, high - low)}%` }}
      />
      <span
        className="absolute top-0 h-3.5 w-1 -translate-x-1/2 rounded-full ring-2 ring-[var(--oc-surface-muted)]"
        style={{ left: `${Math.max(1.5, Math.min(98.5, at(value)))}%`, background: MARK[tone] }}
      />
    </span>
  )
}
