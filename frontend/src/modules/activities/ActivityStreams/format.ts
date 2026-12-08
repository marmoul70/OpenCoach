import type { ActivityChartPoint } from '../../../core/activities'

export function formatPace(secondsPerKm: number | null | undefined): string {
  if (secondsPerKm == null || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '—'
  const total = Math.round(secondsPerKm)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /km`
}

export function paceFromSpeed(speedMps: number | null | undefined): number | null {
  if (speedMps == null || !Number.isFinite(speedMps) || speedMps < 0.5) return null
  return 1000 / speedMps
}

export function formatClock(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—'
  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    : `${minutes}:${String(secs).padStart(2, '0')}`
}

export function formatDistanceKm(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return '—'
  return `${(meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
}

export interface ChartPaths {
  heartRate: string
  pace: string
  heartRateRange: [number, number] | null
  paceRange: [number, number] | null
  duration: number
}

function range(values: number[]): [number, number] | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  // Les extrêmes (départ, arrêts) écrasent la courbe : 2e et 98e centiles.
  const low = sorted[Math.floor((sorted.length - 1) * 0.02)]
  const high = sorted[Math.ceil((sorted.length - 1) * 0.98)]
  return low === high ? [low - 1, high + 1] : [low, high]
}

function path(
  points: ActivityChartPoint[],
  value: (point: ActivityChartPoint) => number | null,
  bounds: [number, number] | null,
  duration: number,
  width: number,
  height: number,
  invert: boolean,
): string {
  if (!bounds || duration <= 0) return ''
  const [low, high] = bounds
  let drawing = false
  const parts: string[] = []
  for (const point of points) {
    const raw = value(point)
    if (raw == null) {
      drawing = false
      continue
    }
    const clamped = Math.min(high, Math.max(low, raw))
    const ratio = (clamped - low) / (high - low)
    const x = (point.time_seconds / duration) * width
    const y = invert ? ratio * height : height - ratio * height
    parts.push(`${drawing ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    drawing = true
  }
  return parts.join(' ')
}

export function buildChartPaths(
  points: ActivityChartPoint[],
  width: number,
  height: number,
): ChartPaths {
  const duration = points.length > 0 ? points[points.length - 1].time_seconds : 0
  const heartRates = points.map(point => point.heart_rate).filter((value): value is number => value != null)
  const paces = points.map(point => point.pace_seconds_per_km).filter((value): value is number => value != null)
  const heartRateRange = range(heartRates)
  const paceRange = range(paces)
  return {
    heartRate: path(points, point => point.heart_rate, heartRateRange, duration, width, height, false),
    // Allure : plus rapide (moins de secondes) en haut.
    pace: path(points, point => point.pace_seconds_per_km, paceRange, duration, width, height, true),
    heartRateRange,
    paceRange,
    duration,
  }
}
