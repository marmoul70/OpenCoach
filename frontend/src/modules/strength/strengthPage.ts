/** Règles pures de la page Renfo : regroupement par mois, libellés, muscles du mois. */

import { mainMuscles, workedMuscles, type Muscle } from '../training/GuidedStrength/muscleMap'
import type { StrengthDone } from './strengthPageApi'

export const KIND_LABELS: Record<StrengthDone['kind'], string> = {
  programme: 'Programme',
  extra: 'En plus',
  carte: 'À la carte',
}

const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })

const noon = (day: string) => new Date(`${day}T12:00:00`)

export function dayLabel(day: string): string {
  return DAY.format(noon(day))
}

/** Séances faites rangées par mois, le plus récent d'abord. */
export function byMonth(items: StrengthDone[]): { label: string, items: StrengthDone[] }[] {
  const groups: { label: string, items: StrengthDone[] }[] = []
  for (const item of items) {
    const label = MONTH.format(noon(item.date))
    const title = label.charAt(0).toUpperCase() + label.slice(1)
    const last = groups[groups.length - 1]
    if (last && last.label === title) last.items.push(item)
    else groups.push({ label: title, items: [item] })
  }
  return groups
}

/** Muscles travaillés par des séances : intensité relative et muscles principaux. */
export function musclesOf(items: StrengthDone[]): { muscles: Partial<Record<Muscle, number>>, mainMuscles: Muscle[] } {
  const muscles = workedMuscles(items.flatMap(item => item.exercises.map(exercise => ({ name: exercise.name, sets: exercise.sets }))))
  return { muscles, mainMuscles: mainMuscles(muscles) }
}

/** Séances des 30 derniers jours (jour compris), pour la carte des muscles. */
export function lastDays(items: StrengthDone[], today: string, days = 30): StrengthDone[] {
  const limit = new Date(noon(today).getTime() - days * 86_400_000)
  return items.filter(item => noon(item.date) > limit)
}

export function sessionsWord(count: number): string {
  return count > 1 ? 'séances' : 'séance'
}
