/** Distance, dénivelé et profil d'une trace, comme le serveur les calcule. */

import type { Position, TrackPoint } from './routeApi'


const STEP_M = 20
const SMOOTH_RADIUS = 2
const NOISE_M = 2

export interface ProfilePoint {
  km: number
  elevation: number | null
  position: Position
}

export interface RouteStats {
  distanceKm: number
  gain: number | null
  loss: number | null
  profile: ProfilePoint[]
}


export function distanceM(a: Position | TrackPoint, b: Position | TrackPoint): number {
  const rad = Math.PI / 180
  const value = Math.sin((b[0] - a[0]) * rad / 2) ** 2
    + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(value)))
}

/** Trace complète, sans répéter le point commun à deux tronçons. */
export function joinLegs(legs: TrackPoint[][]): TrackPoint[] {
  const track: TrackPoint[] = []
  for (const leg of legs) {
    for (const point of leg) {
      const last = track[track.length - 1]
      if (!last || last[0] !== point[0] || last[1] !== point[1]) track.push(point)
    }
  }
  return track
}

export function measureTrack(track: TrackPoint[]): RouteStats {
  if (track.length < 2) return { distanceKm: 0, gain: null, loss: null, profile: [] }
  let total = 0
  let keptAt = 0
  const kept: { meters: number, point: TrackPoint }[] = [{ meters: 0, point: track[0] }]
  for (let index = 1; index < track.length; index += 1) {
    total += distanceM(track[index - 1], track[index])
    if (total - keptAt >= STEP_M || index === track.length - 1) {
      kept.push({ meters: total, point: track[index] })
      keptAt = total
    }
  }

  const heights = smooth(kept.map(item => item.point[2]))
  let gain = 0
  let loss = 0
  let reference = heights?.[0] ?? 0
  for (const height of heights ?? []) {
    const delta = height - reference
    if (Math.abs(delta) < NOISE_M) continue
    if (delta > 0) gain += delta
    else loss -= delta
    reference = height
  }
  return {
    distanceKm: total / 1000,
    gain: heights ? Math.round(gain) : null,
    loss: heights ? Math.round(loss) : null,
    profile: kept.map((item, index) => ({
      km: item.meters / 1000,
      elevation: heights?.[index] ?? null,
      position: [item.point[0], item.point[1]],
    })),
  }
}

/** Altitudes lissées, trous comblés ; null si plus de la moitié manque. */
function smooth(values: (number | null)[]): number[] | null {
  const known = values.filter((value): value is number => value !== null)
  if (known.length === 0 || known.length < values.length / 2) return null
  let last = known[0]
  const filled = values.map(value => {
    if (value !== null) last = value
    return last
  })
  return filled.map((_, index) => {
    const window = filled.slice(Math.max(0, index - SMOOTH_RADIUS), index + SMOOTH_RADIUS + 1)
    return window.reduce((sum, value) => sum + value, 0) / window.length
  })
}
