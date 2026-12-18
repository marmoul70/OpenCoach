import type { RaceType } from '../../races/types'

const TRAIL = new Set(['TrailRun', 'Trail'])
// Même repère que l'estimation des courses : à partir de 10 m de D+ par km, c'est un trail.
const TRAIL_GAIN_PER_KM = 10

export function raceTypeOf(sportType: string, distanceKm: number, gain: number): RaceType {
  return TRAIL.has(sportType) || gain / distanceKm >= TRAIL_GAIN_PER_KM ? 'trail' : 'road'
}
