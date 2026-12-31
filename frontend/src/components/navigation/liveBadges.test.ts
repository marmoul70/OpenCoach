import { describe, expect, it } from 'vitest'

import { checkinBadge, newActivitiesBadge, remindersBadge, todaySessionBadge, weatherBadge } from './liveBadges'

describe('badges du jour', () => {
  it('signale une séance encore à faire aujourd’hui', () => {
    const sessions = [
      { date: '2026-12-19', type: 'easy_run', status: 'planned' },
      { date: '2026-12-19', type: 'rest', status: 'planned' },
      { date: '2026-12-20', type: 'long_run', status: 'planned' },
    ]
    expect(todaySessionBadge(sessions, '2026-12-19')?.description).toBe('séance prévue aujourd’hui')
    expect(todaySessionBadge([{ ...sessions[0], status: 'completed' }], '2026-12-19')).toBeUndefined()
    expect(todaySessionBadge([{ ...sessions[0], status: 'skipped' }], '2026-12-19')).toBeUndefined()
  })

  it('compte les sorties arrivées depuis la dernière visite', () => {
    const activities = [{ start_at: '2026-12-19T07:00:00Z' }, { start_at: '2026-12-18T07:00:00Z' }]
    expect(newActivitiesBadge(activities, '2026-12-18T20:00:00Z')).toEqual({ text: '1', description: 'nouvelle sortie', alert: false })
    expect(newActivitiesBadge(activities, '2026-12-19T09:00:00Z')).toBeUndefined()
    expect(newActivitiesBadge(activities, null)).toBeUndefined()
  })

  it('montre une vigilance du jour tant qu’elle n’est pas finie', () => {
    const now = new Date(2026, 11, 19, 14, 0)
    const wind = { type: 'strong-wind' as const, severity: 'warning' as const, title: 'Vent fort', message: '', time: '2026-12-19T16:00', endTime: '2026-12-19T18:00' }
    expect(weatherBadge([wind], now)?.alert).toBe(true)
    expect(weatherBadge([{ ...wind, time: '2026-12-19T09:00', endTime: '2026-12-19T11:00' }], now)).toBeUndefined()
    expect(weatherBadge([{ ...wind, severity: 'info' }], now)).toBeUndefined()
    expect(weatherBadge([{ ...wind, time: '2026-12-20T09:00', endTime: undefined }], now)).toBeUndefined()
  })

  it('rappelle le ressenti du jour tant qu’il n’est pas noté', () => {
    expect(checkinBadge(false)).toEqual({ text: 'À noter', description: 'ressenti du jour pas encore noté', alert: true })
    expect(checkinBadge(true)).toBeUndefined()
  })

  it('signale les rappels qui ont sonné, en orange', () => {
    expect(remindersBadge(0)).toBeUndefined()
    expect(remindersBadge(1)).toEqual({ text: '1', description: 'rappel à lire', alert: true })
    expect(remindersBadge(12)).toEqual({ text: '9+', description: '12 rappels à lire', alert: true })
  })
})
