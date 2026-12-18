/** « Prêt pour ta prochaine course » : ce que tu as déjà et ce qui manque. Règles pures. */

import type { RaceGear } from '../../core/equipment/gearApi'
import type { Race } from '../races/types'

export interface RaceReady {
  ready: number
  needed: number
  /** Ce qui manque, souvent obligatoire d'abord. */
  missing: { label: string, mandatory: boolean }[]
}

const MAX_MISSING = 3

/** Prochaine course prévue, à partir d'aujourd'hui. */
export function nextRace(races: Race[], today: string): Race | null {
  return races
    .filter(race => race.status === 'planned' && race.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
}

export function raceReady(gear: RaceGear): RaceReady {
  // « Utile » reste facultatif, comme sur la page de la course.
  const needed = gear.items.filter(item => item.level !== 'useful')
  const missing = needed
    .filter(item => item.owned.length === 0)
    .sort((a, b) => Number(b.often_mandatory) - Number(a.often_mandatory))
  return {
    ready: needed.length - missing.length,
    needed: needed.length,
    missing: missing.slice(0, MAX_MISSING).map(item => ({ label: item.label, mandatory: item.often_mandatory })),
  }
}

export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000)
}

/** Date du jour, heure locale, au format AAAA-MM-JJ. */
export function localToday(): string {
  return new Date().toLocaleDateString('sv-SE')
}
