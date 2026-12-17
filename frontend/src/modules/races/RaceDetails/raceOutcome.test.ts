import { describe, expect, it } from 'vitest'

import type { Race, RaceActivityCandidate } from '../types'
import { clearedPayload, minutesFrom, outcomeDraft, outcomePayload, splitMinutes, suggestedActivity } from './raceOutcome'

const race: Race = {
  id: 'r1', name: 'Trail test', location: 'Valombre', date: '2027-02-06', type: 'trail', priority: 'training',
  distanceKm: 42, status: 'planned', notes: 'Dossard 12', actualResult: { source: 'none' },
}
const outing = (id: string, km = 41, sportType = 'Trail Run'): RaceActivityCandidate => ({ id, provider: 'coros', providerActivityId: id, name: id, sportType, distanceM: km * 1000 })

describe('résultat d’une course', () => {
  it('garde la sortie associée et laisse tomber la saisie à la main', () => {
    const draft = { ...outcomeDraft(race, 'completed'), activityId: 'a1', distance: '40', hours: '6', ranking: '88' }
    expect(outcomePayload(race, draft)).toMatchObject({
      status: 'completed', activityId: 'a1', actualDistanceKm: undefined, actualTimeMinutes: undefined, ranking: 88, notes: 'Dossard 12',
    })
  })

  it('note un résultat à la main sans sortie', () => {
    const draft = { ...outcomeDraft(race, 'abandoned'), distance: '27,5', hours: '4', minutes: '10', ranking: '5' }
    expect(outcomePayload(race, draft)).toMatchObject({
      status: 'abandoned', activityId: undefined, actualDistanceKm: 27.5, actualTimeMinutes: 250, ranking: undefined,
    })
  })

  it('efface tout pour un non-départ, ou pour remettre la course à venir', () => {
    const draft = { ...outcomeDraft(race, 'not_participated'), activityId: 'a1', distance: '10', hours: '1' }
    expect(outcomePayload(race, draft)).toMatchObject({ status: 'not_participated', activityId: undefined, actualDistanceKm: undefined, actualTimeMinutes: undefined })
    expect(clearedPayload({ ...race, status: 'completed', activityId: 'a1', ranking: 3 })).toMatchObject({ status: 'planned', activityId: undefined, ranking: undefined, notes: 'Dossard 12' })
  })

  it('coche la sortie du jour quand une seule ressemble à la course', () => {
    expect(suggestedActivity(race, [outing('a')])).toBe('a')
    expect(suggestedActivity(race, [outing('a'), outing('retour au calme', 3)])).toBe('a')
    expect(suggestedActivity(race, [outing('cardio', 0, 'Indoor Cardio')])).toBeNull()
    expect(suggestedActivity(race, [outing('vélo', 60, 'Ride')])).toBeNull()
    expect(suggestedActivity(race, [outing('a'), outing('b')])).toBeNull()
    expect(suggestedActivity({ ...race, activityId: 'b' }, [outing('a'), outing('b')])).toBe('b')
    expect(suggestedActivity({ ...race, status: 'completed' }, [outing('a')])).toBeNull()
  })

  it('convertit les heures et minutes', () => {
    expect(minutesFrom('6', '42')).toBe(402)
    expect(minutesFrom('', '45')).toBe(45)
    expect(minutesFrom('', '')).toBeUndefined()
    expect(splitMinutes(365)).toEqual(['6', '05'])
    expect(splitMinutes(undefined)).toEqual(['', ''])
  })
})
