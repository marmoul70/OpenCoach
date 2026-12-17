/** Saison à venir : rang de chaque course et position sur la ligne qui monte vers l'objectif. */

import { daysUntil } from './RacePage/utils'
import type { Race } from './types'


export interface SeasonPoint {
  race: Race
  /** Part du temps écoulé d'ici la dernière course de la saison (0 à 1). */
  x: number
  /** Hauteur sur la ligne (0 en bas, 1 en haut). */
  y: number
  goal: boolean
}

export interface Season {
  points: SeasonPoint[]
  weeks: number
}

/** Montée douce puis plus franche : la forme se construit vers la fin. */
export function seasonHeight(x: number): number {
  return 0.14 + 0.72 * x ** 1.5
}

/**
 * Courses à venir dans l'ordre. La saison s'arrête au prochain objectif
 * principal ; sans objectif, à la dernière course. Rien à dessiner pour une seule course.
 */
export function buildSeason(upcoming: Race[]): Season | null {
  const goalIndex = upcoming.findIndex(race => race.priority === 'primary')
  const races = goalIndex >= 0 ? upcoming.slice(0, goalIndex + 1) : upcoming
  if (races.length < 2) return null
  const last = Math.max(daysUntil(races[races.length - 1].date), 1)
  return {
    weeks: Math.max(1, Math.round(last / 7)),
    points: races.map((race, index) => {
      const x = Math.min(1, Math.max(0, daysUntil(race.date) / last))
      return { race, x, y: seasonHeight(x), goal: index === goalIndex }
    }),
  }
}
