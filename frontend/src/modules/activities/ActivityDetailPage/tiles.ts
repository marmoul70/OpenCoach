/** Résumés des tuiles de la page d'une sortie (règles pures). */

import type { ActivityBestEfforts, ActivityClimb, ActivityLap } from '../../../core/activities'
import type { PassageRanking } from '../../../core/activities/passagesApi'
import { formatClock, formatPace, paceFromSpeed } from '../ActivityStreams/format'

export interface TileSummary {
  value: string
  note: string
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

/** Tours : leur nombre et l'allure du plus rapide (tours d'au moins 400 m). */
export function lapsSummary(laps: ActivityLap[]): TileSummary | null {
  if (laps.length < 2) return null
  const timed = laps.filter(lap => (lap.distance_m ?? 0) >= 400 && lap.average_speed_mps)
  const fastest = timed.reduce<ActivityLap | null>((best, lap) => (!best || (lap.average_speed_mps ?? 0) > (best.average_speed_mps ?? 0) ? lap : best), null)
  return {
    value: plural(laps.length, 'tour'),
    note: fastest ? `Le plus rapide à ${formatPace(paceFromSpeed(fastest.average_speed_mps))}` : 'Temps, allure et FC de chaque tour',
  }
}

/** Meilleurs efforts : le plus long, puis les distances repères. */
export function effortsSummary(efforts: ActivityBestEfforts | undefined): TileSummary | null {
  const distances = efforts?.distances ?? []
  const power = efforts?.power ?? []
  if (distances.length > 0) {
    const longest = distances[distances.length - 1]
    return { value: `${longest.label} en ${formatClock(longest.duration_seconds)}`, note: distances.map(effort => effort.label).join(' · ') }
  }
  if (power.length > 0) return { value: `${power[0].watts} W`, note: `Puissance max sur ${power[0].label}` }
  return null
}

/** Montées et descentes : combien, et le plus gros dénivelé. */
export function climbsSummary(climbs: ActivityClimb[]): TileSummary | null {
  if (climbs.length === 0) return null
  const up = climbs.filter(climb => climb.kind === 'climb')
  const down = climbs.length - up.length
  const biggest = Math.max(0, ...up.map(climb => climb.elevation_m))
  const value = up.length > 0 ? plural(up.length, 'montée') : plural(down, 'descente')
  const parts = [up.length > 0 && down > 0 ? plural(down, 'descente') : null, biggest > 0 ? `la plus grosse +${biggest} m` : null].filter(Boolean)
  return { value, note: parts.join(' · ') || 'Touche-en une pour la voir sur la carte' }
}

/** Même boucle : ton classement parmi tes passages. */
export function routeSummary(route: PassageRanking | null | undefined): TileSummary | null {
  if (!route || route.count < 2) return null
  return { value: route.rank === 1 ? 'Ton meilleur temps' : `${route.rank}e sur ${route.count}`, note: `${plural(route.count, 'passage')} sur ce parcours` }
}
