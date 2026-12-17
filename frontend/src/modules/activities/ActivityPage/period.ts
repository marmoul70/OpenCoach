/**
 * Période de la page Activités : bornes, période d'avant (pour l'écart),
 * totaux et barres du graphique. Règles pures, sans affichage.
 */

import type { ActivitySummary } from '../../../core/activities'

import { sportFamily, type SportFamily } from './sport'
import {
  formatIsoDate,
  formatSummaryDuration,
  type PeriodFilter,
} from './utils'


export interface PeriodRange {
  /** Premier jour de la période, à minuit (``null`` : tout l'historique). */
  start: Date | null
  /** Premier jour de la période d'avant, de même longueur. */
  previousStart: Date | null
}

export interface Totals {
  count: number
  distanceM: number
  durationSeconds: number
  elevationM: number
}

export type Measure = 'distance' | 'duration'

export interface Bucket extends Totals {
  key: string
  /** Nom complet, lu et affiché quand la barre est choisie. */
  title: string
  /** Repère sous la barre ; vide quand il n'y a pas la place pour tous. */
  label: string
  current: boolean
}

type Step = 'day' | 'week' | 'month' | 'year'


export const FAMILY_LABELS: Record<SportFamily, string> = {
  run: 'Course',
  trail: 'Trail',
  bike: 'Vélo',
  swim: 'Natation',
  strength: 'Renforcement',
  walk: 'Marche',
  other: 'Autre',
}

/** Nom de la période d'avant, sous l'écart. */
export const PREVIOUS_LABELS: Record<PeriodFilter, string> = {
  '7d': 'sur les 7 j d’avant',
  '30d': 'sur les 30 j d’avant',
  '3m': 'sur les 3 mois d’avant',
  '6m': 'sur les 6 mois d’avant',
  '1y': 'sur l’année d’avant',
  all: '',
}


export function activityDate(activity: ActivitySummary): Date {
  return new Date(activity.start_at_local ?? activity.start_at)
}

function shifted(today: Date, { days = 0, months = 0 }: { days?: number, months?: number }): Date {
  return new Date(today.getFullYear(), today.getMonth() - months, today.getDate() - days)
}

/** « 7 j » = aujourd'hui et les six jours d'avant, en jours entiers. */
export function periodRange(period: PeriodFilter, today: Date = new Date()): PeriodRange {
  switch (period) {
    case '7d': return { start: shifted(today, { days: 6 }), previousStart: shifted(today, { days: 13 }) }
    case '30d': return { start: shifted(today, { days: 29 }), previousStart: shifted(today, { days: 59 }) }
    case '3m': return { start: shifted(today, { months: 3 }), previousStart: shifted(today, { months: 6 }) }
    case '6m': return { start: shifted(today, { months: 6 }), previousStart: shifted(today, { months: 12 }) }
    case '1y': return { start: shifted(today, { months: 12 }), previousStart: shifted(today, { months: 24 }) }
    case 'all': return { start: null, previousStart: null }
  }
}


export function totalsOf(activities: ActivitySummary[]): Totals {
  const totals: Totals = { count: activities.length, distanceM: 0, durationSeconds: 0, elevationM: 0 }
  for (const activity of activities) {
    totals.distanceM += activity.distance_m ?? 0
    totals.durationSeconds += activity.moving_time_seconds ?? activity.elapsed_time_seconds ?? 0
    totals.elevationM += activity.elevation_gain_m ?? 0
  }
  return totals
}

/** Kilomètres en grand, ou temps quand aucune sortie n'a de distance (renforcement seul). */
export function measureOf(totals: Totals): Measure {
  return totals.distanceM >= 50 || totals.durationSeconds === 0 ? 'distance' : 'duration'
}

export function measured(totals: Totals, measure: Measure): number {
  return measure === 'distance' ? totals.distanceM : totals.durationSeconds
}

/** « 5 sorties · 5 h 10 · 520 m D+ » : ce que le grand chiffre ne dit pas. */
export function totalsLine(totals: Totals, measure: Measure): string {
  return [
    `${totals.count} ${totals.count > 1 ? 'sorties' : 'sortie'}`,
    measure === 'distance' && totals.durationSeconds > 0 ? formatSummaryDuration(totals.durationSeconds) : null,
    totals.elevationM >= 1 ? `${Math.round(totals.elevationM).toLocaleString('fr-FR')} m D+` : null,
  ].filter(Boolean).join(' · ')
}


/** Écart avec la période d'avant ; ``null`` s'il n'y a rien à comparer. */
export function deltaLabel(current: Totals, previous: Totals, measure: Measure): string | null {
  const before = measured(previous, measure)
  if (before <= 0) return null
  const gap = measured(current, measure) - before
  const sign = gap > 0 ? '+' : '−'
  const size = Math.abs(gap)

  if (measure === 'duration') {
    return size < 60 ? 'Pareil' : `${sign}${formatSummaryDuration(size)}`
  }
  if (size < 500) return 'Pareil'
  return `${sign}${Math.round(size / 1000).toLocaleString('fr-FR')} km`
}


const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('fr-FR', options)
  return (date: Date) => formatter.format(date)
}
const dayTitle = format({ weekday: 'long', day: 'numeric', month: 'long' })
const dayLetter = format({ weekday: 'narrow' })
const shortDay = format({ day: 'numeric', month: 'short' })
const monthTitle = format({ month: 'long', year: 'numeric' })
const monthShort = format({ month: 'short' })
const monthLetter = format({ month: 'narrow' })

function floor(date: Date, step: Step): Date {
  const [year, month, day] = [date.getFullYear(), date.getMonth(), date.getDate()]
  if (step === 'day') return new Date(year, month, day)
  if (step === 'week') return new Date(year, month, day - ((date.getDay() + 6) % 7))
  return step === 'month' ? new Date(year, month, 1) : new Date(year, 0, 1)
}

function next(date: Date, step: Step): Date {
  const [year, month, day] = [date.getFullYear(), date.getMonth(), date.getDate()]
  if (step === 'day') return new Date(year, month, day + 1)
  if (step === 'week') return new Date(year, month, day + 7)
  return step === 'month' ? new Date(year, month + 1, 1) : new Date(year + 1, 0, 1)
}

function stepOf(period: PeriodFilter, start: Date, today: Date): Step {
  if (period === '7d') return 'day'
  if (period === '30d' || period === '3m') return 'week'
  if (period !== 'all') return 'month'
  const months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth()
  return months <= 12 ? 'month' : 'year'
}

function titleOf(date: Date, step: Step): string {
  if (step === 'day') return dayTitle(date)
  if (step === 'week') return `semaine du ${shortDay(date)}`
  return step === 'month' ? monthTitle(date) : String(date.getFullYear())
}

function labelOf(date: Date, step: Step, index: number, count: number): string {
  if (step === 'day') return dayLetter(date)
  if (step === 'year') return count <= 8 || (count - 1 - index) % 2 === 0 ? String(date.getFullYear()) : ''
  if (step === 'month') return count <= 8 ? monthShort(date) : monthLetter(date)
  if (count > 7) return (count - 1 - index) % 4 === 0 ? shortDay(date) : ''
  return `${date.getDate()}–${new Date(date.getFullYear(), date.getMonth(), date.getDate() + 6).getDate()}`
}

/** Une barre par jour, semaine, mois ou année selon la longueur de la période, vides compris. */
export function periodBuckets(
  activities: ActivitySummary[],
  period: PeriodFilter,
  today: Date = new Date(),
): Bucket[] {
  const groups = new Map<string, ActivitySummary[]>()
  const first = activities.reduce<Date | null>((oldest, activity) => {
    const date = activityDate(activity)
    return !oldest || date < oldest ? date : oldest
  }, null)
  const start = periodRange(period, today).start ?? first
  if (!start) return []

  const step = stepOf(period, start, today)
  for (const activity of activities) {
    const key = formatIsoDate(floor(activityDate(activity), step))
    groups.set(key, [...(groups.get(key) ?? []), activity])
  }

  const days: Date[] = []
  for (let date = floor(start, step); date <= today; date = next(date, step)) days.push(date)

  return days.map((date, index) => {
    const key = formatIsoDate(date)
    return {
      ...totalsOf(groups.get(key) ?? []),
      key,
      title: titleOf(date, step),
      label: labelOf(date, step, index, days.length),
      current: index === days.length - 1,
    }
  })
}


/** Sports présents dans la période, du plus pratiqué au moins pratiqué. */
export function familyCounts(
  activities: ActivitySummary[],
  selected: SportFamily | 'all',
): Array<[SportFamily, number]> {
  const counts = new Map<SportFamily, number>()
  if (selected !== 'all') counts.set(selected, 0)
  for (const activity of activities) {
    const family = sportFamily(activity.sport_type)
    counts.set(family, (counts.get(family) ?? 0) + 1)
  }
  return [...counts].sort((left, right) => right[1] - left[1] || FAMILY_LABELS[left[0]].localeCompare(FAMILY_LABELS[right[0]], 'fr'))
}

