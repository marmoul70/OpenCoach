import { describe, expect, it } from 'vitest'

import type { AppNotification } from './notificationsApi'
import { destinationLabel, fullTime, groupByDay, kindOf, matches, shortTime } from './notificationGroups'

const NOW = new Date(2026, 11, 19, 18, 0)
const at = (day: number, hour = 9, month = 11): string => new Date(2026, month, day, hour, 0).toISOString()
const item = (id: string, created_at: string, extra: Partial<AppNotification> = {}): AppNotification => ({
  id, title: id, body: '', category: 'training', severity: 'info', url: null, created_at, read_at: null, ...extra,
})

describe('notifications rangées', () => {
  it('regroupe par jour puis par mois', () => {
    const groups = groupByDay([item('a', at(19)), item('b', at(19, 8)), item('c', at(18)), item('d', at(15)), item('e', at(28, 9, 10))], NOW)
    expect(groups.map(group => [group.label, group.items.map(entry => entry.id).join('')])).toEqual([
      ['Aujourd’hui', 'ab'], ['Hier', 'c'], ['Cette semaine', 'd'], ['Novembre 2026', 'e'],
    ])
  })

  it('donne une heure courte puis une date', () => {
    expect(shortTime(at(19, 9), NOW)).toBe('9:00')
    expect(shortTime(at(18, 21), NOW)).toBe('21:00')
    expect(shortTime(at(16), NOW)).toBe('mer.')
    expect(shortTime(at(2), NOW)).toBe('2 déc.')
    expect(fullTime(at(19, 9), NOW)).toBe('aujourd’hui 9:00')
    expect(fullTime(at(18, 9), NOW)).toBe('hier 9:00')
  })

  it('filtre par type et non lues', () => {
    const system = item('s', at(19), { category: 'system', read_at: at(19) })
    expect(kindOf(item('x', at(19), { category: 'inconnu' }))).toBe('system')
    expect(matches(system, 'system')).toBe(true)
    expect(matches(system, 'unread')).toBe(false)
    expect(matches(item('c', at(19), { category: 'coaching' }), 'coaching')).toBe(true)
  })

  it('nomme le bouton selon l’adresse', () => {
    expect(destinationLabel('/training?session=abc&date=2026-12-12')).toBe('Voir la séance')
    expect(destinationLabel('/training/abc')).toBe('Voir la séance')
    expect(destinationLabel('/admin?section=journal')).toBe('Ouvrir le journal')
    expect(destinationLabel('/feeling')).toBe('Noter mon ressenti')
    expect(destinationLabel('/')).toBe('Voir la forme du jour')
    expect(destinationLabel(null)).toBeNull()
  })
})
