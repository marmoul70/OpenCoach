/** Règles pures du graphique des phases du sommeil. */

import type { SleepStage } from './sleepNightApi'

/** De haut en bas, comme les applications de montre : éveil, paradoxal, léger, profond. */
export const STAGE_ORDER: SleepStage[] = ['awake', 'rem', 'light', 'deep']

export const STAGE_LABELS: Record<SleepStage, string> = {
  awake: 'Éveil',
  rem: 'Paradoxal',
  light: 'Léger',
  deep: 'Profond',
}

/** Bleus du plus clair au plus foncé ; l'éveil en orange (aucun vert). */
export const STAGE_COLORS: Record<SleepStage, string> = {
  awake: 'var(--oc-warning)',
  rem: '#7b93ff',
  light: '#b7c5ff',
  deep: 'var(--oc-accent)',
}

/** « 8 h 34 », « 45 min ». */
export function minutesText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return `${hours} h ${String(rest).padStart(2, '0')}`
}

export function share(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)} %` : '–'
}

/** Jour au format AAAA-MM-JJ, à l'heure locale. */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() + delta)
  return isoDay(date)
}

/** « Cette nuit », sinon « Nuit du 22 au 23 décembre » (une nuit est rangée à son jour de réveil). */
export function nightTitle(day: string, today: string): string {
  if (day === today) return 'Cette nuit'
  const wake = new Date(`${day}T12:00:00`)
  const bed = new Date(`${shiftDay(day, -1)}T12:00:00`)
  const month = wake.toLocaleDateString('fr-FR', { month: 'long' })
  return bed.getMonth() === wake.getMonth()
    ? `Nuit du ${bed.getDate()} au ${wake.getDate()} ${month}`
    : `Nuit du ${bed.getDate()} ${bed.toLocaleDateString('fr-FR', { month: 'long' })} au ${wake.getDate()} ${month}`
}
