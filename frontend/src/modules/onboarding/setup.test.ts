import { describe, expect, it } from 'vitest'

import { defaultAthleteProfile } from '../../core/profile'
import { ageOn, applyDraft, blocker, draftFrom, draftLevel, draftTolerance, estimateQuery, type Estimates } from './setup'

const TODAY = new Date(2026, 11, 25)
const HEART: Estimates['heart'] = {
  max_heart_rate: 180, max_estimated: true, threshold_heart_rate_1: 144, threshold_heart_rate_2: 162,
  zones: { z1: 136, z2: 144, z3: 152, z4: 160, z5: 180 },
}

describe('premier réglage', () => {
  it('calcule l’âge à la date du jour', () => {
    expect(ageOn('1986-12-26', TODAY)).toBe(39)
    expect(ageOn('1986-12-25', TODAY)).toBe(40)
    expect(ageOn('', TODAY)).toBeNull()
  })

  it('bloque tant qu’une étape est incomplète', () => {
    const draft = { ...draftFrom(defaultAthleteProfile), birthDate: '' }
    expect(blocker('you', draft, { heart: null, vma: null }, TODAY)).toMatch(/date de naissance/)
    expect(blocker('you', { ...draft, birthDate: '1986-05-01' }, { heart: null, vma: null }, TODAY)).toBeNull()
    expect(blocker('week', { ...draft, sessions: '4', days: [1, 3] }, { heart: null, vma: null }, TODAY)).toMatch(/au moins 4 jours/)
    expect(blocker('pace', { ...draft, paceMode: 'race' }, { heart: HEART, vma: null }, TODAY)).toMatch(/temps plausible/)
  })

  it('demande les estimations au serveur', () => {
    const draft = { ...draftFrom(defaultAthleteProfile), birthDate: '1986-05-01', paceMode: 'race' as const, raceMinutes: '50' }
    expect(estimateQuery(draft, TODAY)).toBe('age=40&race_km=10&race_seconds=3000')
  })

  it('enregistre zones, seuils et VMA estimés', () => {
    const draft = { ...draftFrom(defaultAthleteProfile), birthDate: '1986-05-01', paceMode: 'race' as const, sessions: '3', days: [1, 3, 6] }
    const profile = applyDraft(defaultAthleteProfile, draft, { heart: HEART, vma: 13.7 })
    expect(profile.physiology.maxHeartRate).toBe(180)
    expect(profile.physiology.thresholdHeartRate2).toBe(162)
    expect(profile.physiology.heartRateZones.z2).toEqual({ maxBpm: 144 })
    expect(profile.physiology.vma).toBe(13.7)
    expect(profile.training.availableDays).toEqual([1, 3, 6])
    expect(profile.training.weeklySessions).toBe(3)
    expect(applyDraft(defaultAthleteProfile, { ...draft, paceMode: 'unknown' }, { heart: HEART, vma: 13.7 }).physiology.vma).toBe(defaultAthleteProfile.physiology.vma)
  })

  it('propose un niveau d’après le temps de course, tant que l’athlète n’a pas choisi', () => {
    const draft = { ...draftFrom(defaultAthleteProfile), hours: '' }
    expect([draftLevel(draft), draftTolerance(draft)]).toEqual(['beginner', 'prudent'])
    expect([draftLevel({ ...draft, hours: '3,5' }), draftTolerance({ ...draft, hours: '3,5' })]).toEqual(['intermediate', 'normal'])
    expect(draftLevel({ ...draft, hours: '6' })).toBe('advanced')
    expect(draftLevel({ ...draft, hours: '9' })).toBe('expert')
    const chosen = applyDraft(defaultAthleteProfile, { ...draft, hours: '6', experience: 'intermediate', tolerance: 'prudent' }, { heart: HEART, vma: null })
    expect(chosen.training).toMatchObject({ experience: 'intermediate', fatigueTolerance: 'prudent' })
  })
})
