import type { ActivityChartPoint, HeartRateZoneTime } from '../../../core/activities'

export type TrackColorMode = 'heart-rate' | 'pace'

export interface TrackPoint {
  latitude: number
  longitude: number
  heartRate: number | null
  pace: number | null
  altitude: number | null
  distance: number | null
}

export interface TrackSegment {
  color: string
  positions: Array<[number, number]>
}

export const ZONE_HEX: Record<string, string> = {
  Z1: '#8fb8de',
  Z2: '#3c8dde',
  Z3: '#f2b33d',
  Z4: '#f07b2b',
  Z5: '#e5383b',
}
const NEUTRAL = '#64748b'
// Allure : du plus lent (bleu) au plus rapide (rouge).
// Même rampe que les zones (lent = Z1, rapide = Z5), sans vert.
const PACE_SCALE = ['#8fb8de', '#3c8dde', '#f2b33d', '#f07b2b', '#e5383b']

export function trackPoints(chart: ActivityChartPoint[]): TrackPoint[] {
  return chart
    .filter(point => point.latitude != null && point.longitude != null)
    .map(point => ({
      latitude: point.latitude as number,
      longitude: point.longitude as number,
      heartRate: point.heart_rate,
      pace: point.pace_seconds_per_km,
      altitude: point.altitude_m ?? null,
      distance: point.distance_m,
    }))
}

function percentile(sorted: number[], ratio: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * ratio)))]
}

export function makeColorizer(
  points: TrackPoint[],
  mode: TrackColorMode,
  zones: HeartRateZoneTime[],
): (point: TrackPoint) => string {
  if (mode === 'heart-rate') {
    return point => {
      if (point.heartRate == null || zones.length === 0) return NEUTRAL
      const zone = zones.find(item => point.heartRate! <= item.max_bpm) ?? zones[zones.length - 1]
      return ZONE_HEX[zone.zone] ?? NEUTRAL
    }
  }
  const paces = points.map(point => point.pace).filter((value): value is number => value != null).sort((a, b) => a - b)
  if (paces.length === 0) return () => NEUTRAL
  const fast = percentile(paces, 0.05)
  const slow = percentile(paces, 0.95)
  return point => {
    if (point.pace == null) return NEUTRAL
    if (slow <= fast) return PACE_SCALE[2]
    const ratio = Math.min(1, Math.max(0, (slow - point.pace) / (slow - fast)))
    return PACE_SCALE[Math.min(PACE_SCALE.length - 1, Math.floor(ratio * PACE_SCALE.length))]
  }
}

/** Regroupe les points consécutifs de même couleur en tronçons continus. */
export function buildSegments(points: TrackPoint[], colorOf: (point: TrackPoint) => string): TrackSegment[] {
  const segments: TrackSegment[] = []
  points.forEach((point, index) => {
    const color = colorOf(point)
    const position: [number, number] = [point.latitude, point.longitude]
    const current = segments[segments.length - 1]
    if (current && current.color === color) {
      current.positions.push(position)
      return
    }
    // Le tronçon repart du dernier point du précédent : pas de trou.
    const previous = index > 0 ? points[index - 1] : null
    segments.push({
      color,
      positions: previous ? [[previous.latitude, previous.longitude], position] : [position],
    })
  })
  return segments
}

export interface ElevationProfile {
  path: string
  area: string
  minimum: number
  maximum: number
}

export function buildElevationProfile(points: ActivityChartPoint[], width: number, height: number): ElevationProfile | null {
  const samples = points
    .filter(point => point.altitude_m != null && point.distance_m != null)
    .map(point => ({ x: point.distance_m as number, y: point.altitude_m as number }))
  if (samples.length < 2) return null
  const minimum = Math.min(...samples.map(sample => sample.y))
  const maximum = Math.max(...samples.map(sample => sample.y))
  const total = samples[samples.length - 1].x - samples[0].x
  if (total <= 0) return null
  const span = Math.max(maximum - minimum, 10)
  const coordinates = samples.map(sample => {
    const x = ((sample.x - samples[0].x) / total) * width
    const y = height - ((sample.y - minimum) / span) * (height - 4) - 2
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  })
  const path = `M${coordinates.join(' L')}`
  return { path, area: `${path} L${width} ${height} L0 ${height} Z`, minimum, maximum }
}
