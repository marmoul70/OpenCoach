/**
 * Badges du menu qui suivent la journée : séance du jour (Plan), nouvelles
 * sorties (Activités), vigilance météo en cours (Météo) et ressenti du jour
 * pas encore noté (Ressenti), rappels qui ont sonné (Rappels). Règles pures.
 */

import type { WeatherAlert } from '../../modules/weather/alerts'

import type { MenuBadge } from './useMenuBadges'

interface DaySession {
  date: string
  type: string
  status: string
}

/** Séances encore à faire aujourd'hui (repos, faites et annulées écartées). */
export function todaySessionBadge(sessions: DaySession[], today: string): MenuBadge | undefined {
  const count = sessions.filter(session => session.date === today && session.status === 'planned' && session.type !== 'rest').length
  if (count === 0) return undefined
  return {
    text: 'Auj.',
    description: count > 1 ? `${count} séances prévues aujourd’hui` : 'séance prévue aujourd’hui',
    alert: false,
  }
}

/** Sorties arrivées depuis la dernière visite de la page Activités. */
export function newActivitiesBadge(activities: { start_at: string }[], seenAt: string | null): MenuBadge | undefined {
  if (!seenAt) return undefined
  const seen = Date.parse(seenAt)
  const count = activities.filter(activity => Date.parse(activity.start_at) > seen).length
  if (count === 0) return undefined
  return {
    text: count > 9 ? '9+' : String(count),
    description: count > 1 ? `${count} nouvelles sorties` : 'nouvelle sortie',
    alert: false,
  }
}

/** Vigilance (orange ou rouge) aujourd'hui, pas encore terminée. La simple pluie n'en est pas une. */
export function weatherBadge(alerts: WeatherAlert[], now: Date): MenuBadge | undefined {
  const day = localDay(now)
  const current = alerts.filter(alert => {
    if (alert.severity === 'info') return false
    if (!alert.time) return true
    if (alert.time.slice(0, 10) !== day) return false
    const end = Date.parse(alert.endTime ?? alert.time) + 60 * 60 * 1000
    return end > now.getTime()
  })
  if (current.length === 0) return undefined
  const titles = [...new Set(current.map(alert => alert.title))]
  return {
    text: '!',
    description: `vigilance météo aujourd’hui : ${titles.join(', ').toLowerCase()}`,
    alert: true,
  }
}

/** Ressenti du jour pas encore noté : une action à faire, donc en orange. */
export function checkinBadge(noted: boolean): MenuBadge | undefined {
  if (noted) return undefined
  return { text: 'À noter', description: 'ressenti du jour pas encore noté', alert: true }
}

/** Rappels qui ont sonné et pas encore vus sur la page Rappels : à lire, donc en orange. */
export function remindersBadge(count: number): MenuBadge | undefined {
  if (count <= 0) return undefined
  return {
    text: count > 9 ? '9+' : String(count),
    description: count > 1 ? `${count} rappels à lire` : 'rappel à lire',
    alert: true,
  }
}

export function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
