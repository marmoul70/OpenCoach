/** Textes et tracé de la carte nuit d'une course : règles pures. */

import type { Point } from '../../components/charts/paths'
import { formatPlanDuration } from './racePlanApi'
import { daysUntil, formatNumber } from './RacePage/utils'
import type { Race } from './types'


/** « J- » + jours avant la course, ou le résultat une fois courue. */
export function heroCount(race: Race): { prefix: string, value: string } {
  if (race.status === 'completed') {
    const minutes = race.actualResult?.durationMinutes ?? race.actualTimeMinutes
    return { prefix: '', value: minutes != null ? formatPlanDuration(Math.round(minutes)) : 'Terminée' }
  }
  if (race.status === 'abandoned') return { prefix: '', value: 'Abandon' }
  if (race.status === 'not_participated') return { prefix: '', value: 'Non courue' }
  const days = daysUntil(race.date)
  if (days < 0) return { prefix: '', value: 'Courue ?' }
  return days === 0 ? { prefix: '', value: 'Jour J' } : { prefix: 'J-', value: String(days) }
}

export function heroFigures(race: Race): [string, string][] {
  const done = race.status === 'completed' || race.status === 'abandoned'
  const distance = (done ? race.actualResult?.distanceKm ?? race.actualDistanceKm : undefined) ?? race.distanceKm
  const gain = (done ? race.actualResult?.elevationGainM ?? race.actualElevationGainM : undefined) ?? race.elevationGainM
  const figures: [string, string][] = [['distance', `${formatNumber(distance)} km`]]
  if (gain) figures.push(['D+', `${formatNumber(Math.round(gain))} m`])
  if (race.targetTimeMinutes) figures.push(['objectif', formatPlanDuration(race.targetTimeMinutes)])
  if (race.status === 'completed' && race.ranking != null) figures.push(['classement', `${race.ranking}e`])
  return figures
}

/** Profil ramené à une cinquantaine de points (moyenne par tranche), dans un cadre largeur × hauteur. */
export function profilePoints(values: number[], width: number, height: number): Point[] {
  if (values.length < 2) return []
  const size = Math.min(values.length, 56)
  const reduced = Array.from({ length: size }, (_, index) => {
    const from = Math.floor(index * values.length / size)
    const slice = values.slice(from, Math.max(from + 1, Math.floor((index + 1) * values.length / size)))
    return slice.reduce((sum, value) => sum + value, 0) / slice.length
  })
  const low = Math.min(...reduced)
  // Marge pour qu'un parcours plat ne paraisse pas montagneux.
  const span = Math.max(Math.max(...reduced) - low, 80)
  return reduced.map((value, index) => [
    index / (size - 1) * width,
    height * 0.9 - (value - low) / span * height * 0.84,
  ] as const)
}
