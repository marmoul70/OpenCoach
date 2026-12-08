/**
 * Calculs du fil des activités : chiffres affichés sur une carte et
 * regroupement des sorties par semaine.
 */

import type {
  ActivitySummary,
} from '../../../core/activities'

import {
  showsPace,
  sportFamily,
} from './sport'

import {
  calculatePaceSecondsPerKm,
  formatIsoDate,
  formatPaceSeconds,
  formatSummaryDuration,
} from './utils'


export interface Metric {
  label: string
  value: string
  unit?: string
}


export function activityMetrics(
  activity: ActivitySummary,
): Metric[] {
  const family = sportFamily(activity.sport_type)
  const seconds = activity.moving_time_seconds ?? activity.elapsed_time_seconds ?? null
  const metrics: Metric[] = []

  if (activity.distance_m && activity.distance_m >= 50) {
    metrics.push({
      label: 'Distance',
      value: (activity.distance_m / 1000).toLocaleString('fr-FR', {
        minimumFractionDigits: activity.distance_m < 10000 ? 2 : 1,
        maximumFractionDigits: activity.distance_m < 10000 ? 2 : 1,
      }),
      unit: 'km',
    })
  }

  if (seconds) {
    metrics.push({
      label: 'Durée',
      value: formatSummaryDuration(seconds),
    })
  }

  const pace = calculatePaceSecondsPerKm(activity.distance_m, seconds)
  if (pace != null && showsPace(family) && pace < 20 * 60) {
    metrics.push({
      label: 'Allure',
      value: formatPaceSeconds(pace),
      unit: '/km',
    })
  }

  if (activity.elevation_gain_m && activity.elevation_gain_m >= 10) {
    metrics.push({
      label: 'D+',
      value: Math.round(activity.elevation_gain_m).toLocaleString('fr-FR'),
      unit: 'm',
    })
  }

  if (activity.average_heart_rate) {
    metrics.push({
      label: 'FC moy.',
      value: String(Math.round(activity.average_heart_rate)),
      unit: 'bpm',
    })
  }

  return metrics.slice(0, 4)
}


export interface ActivityWeek {
  monday: string
  activities: ActivitySummary[]
}


function activityDate(
  activity: ActivitySummary,
): Date {
  return new Date(activity.start_at_local ?? activity.start_at)
}


function mondayOf(
  date: Date,
): string {
  const monday = new Date(date)
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return formatIsoDate(monday)
}


/** Regroupe des sorties déjà triées par semaine (lundi), dans le même ordre. */
export function groupByWeek(
  activities: ActivitySummary[],
): ActivityWeek[] {
  const weeks: ActivityWeek[] = []

  for (const activity of activities) {
    const monday = mondayOf(activityDate(activity))
    const last = weeks[weeks.length - 1]

    if (last && last.monday === monday) {
      last.activities.push(activity)
    } else {
      weeks.push({ monday, activities: [activity] })
    }
  }

  return weeks
}


export function weekTitle(
  monday: string,
  today: Date = new Date(),
): string {
  const current = mondayOf(today)
  const previous = new Date(`${current}T12:00:00`)
  previous.setDate(previous.getDate() - 7)

  if (monday === current) {
    return 'Cette semaine'
  }

  if (monday === formatIsoDate(previous)) {
    return 'Semaine dernière'
  }

  const label = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${monday}T12:00:00`))

  return `Semaine du ${label}`
}
