/**
 * Course du soleil par-dessus les barres de pluie : courbe sur 24 h, au-dessus de
 * l'horizon entre le lever et le coucher, position du soleil maintenant. Ne capte
 * pas le toucher : les barres restent touchables à travers.
 */

const H = 100
const HORIZON = 82

function decimalHour(value: string): number | null {
  const match = /T(\d{2}):(\d{2})/.exec(value)
  return match ? Number(match[1]) + Number(match[2]) / 60 : null
}

/** Hauteur du soleil (1 = midi solaire, 0 = horizon, négatif la nuit). */
function height(hour: number, rise: number, set: number): number {
  if (hour >= rise && hour <= set) return Math.sin(Math.PI * (hour - rise) / (set - rise))
  const night = 24 - (set - rise)
  const since = hour > set ? hour - set : hour + 24 - set
  return -0.15 * Math.sin(Math.PI * since / night)
}

const y = (value: number) => HORIZON - value * (HORIZON - 6)

function label(hour: number): string {
  const minutes = Math.round(hour * 60)
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

/** Courbe posée sur toute la zone des barres (le parent est en position relative). */
export function SunCurve({ sunrise, sunset, now }: { sunrise: string, sunset: string, now: number | null }) {
  const rise = decimalHour(sunrise)
  const set = decimalHour(sunset)
  if (rise === null || set === null || set <= rise) return null
  const points = Array.from({ length: 97 }, (_, index) => index / 4).map(hour => `${hour.toFixed(2)},${y(height(hour, rise, set)).toFixed(2)}`)
  const day = Array.from({ length: 41 }, (_, index) => rise + (set - rise) * index / 40).map(hour => `${hour.toFixed(2)},${y(height(hour, rise, set)).toFixed(2)}`)
  const sunUp = now !== null && now >= rise && now <= set

  return (
    <div className="pointer-events-none absolute inset-0">
      <svg viewBox={`0 0 24 ${H}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible" role="img" aria-label={`Soleil : lever à ${label(rise)}, coucher à ${label(set)}`}>
        <polygon points={`${rise},${HORIZON} ${day.join(' ')} ${set},${HORIZON}`} fill="#ffb27a" opacity="0.18" />
        <line x1="0" x2="24" y1={HORIZON} y2={HORIZON} stroke="#f08a3c" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <polyline points={points.join(' ')} fill="none" stroke="#f08a3c" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {sunUp && (
        <span
          aria-hidden="true"
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--oc-surface)] bg-[#f08a3c]"
          style={{ left: `${now / 24 * 100}%`, top: `${y(height(now, rise, set))}%` }}
        />
      )}
    </div>
  )
}

/** Heures de lever et de coucher, sous l'axe des heures. */
export function SunTimes({ sunrise, sunset }: { sunrise: string, sunset: string }) {
  const rise = decimalHour(sunrise)
  const set = decimalHour(sunset)
  if (rise === null || set === null) return null
  return (
    <p className="mt-1 flex gap-4 text-[13px] text-[var(--oc-muted)]">
      <span className="flex items-center gap-1.5"><i aria-hidden="true" className="h-[3px] w-3.5 rounded-full bg-[#f08a3c]" />Soleil</span>
      <span>Lever <b className="font-semibold text-[var(--oc-text)]">{label(rise)}</b></span>
      <span>Coucher <b className="font-semibold text-[var(--oc-text)]">{label(set)}</b></span>
    </p>
  )
}
