import { describe, expect, it } from 'vitest'

import { intervalsAction } from './intervalsAction'
import type { TrainingSession } from './types'

const base = { id: 's1', status: 'planned', type: 'threshold', sportType: 'Run', prescription: { steps: [] } } as unknown as TrainingSession

describe('intervalsAction', () => {
  it('propose l’envoi, puis la mise à jour une fois envoyée', () => {
    expect(intervalsAction(base)?.label).toBe('Envoyer sur ta montre')
    expect(intervalsAction({ ...base, intervalsSyncStatus: 'synced' })?.label).toBe('Mettre à jour sur ta montre')
    expect(intervalsAction({ ...base, intervalsSyncStatus: 'failed' })?.label).toBe('Réessayer l’envoi')
  })

  it('rien pour une séance faite ou un repos, grisé sans étapes', () => {
    expect(intervalsAction({ ...base, status: 'completed' } as TrainingSession)).toBeNull()
    expect(intervalsAction({ ...base, type: 'rest' })).toBeNull()
    expect(intervalsAction({ ...base, prescription: undefined } as unknown as TrainingSession)?.unavailable).toBe(true)
  })

  it('grisé pour un renforcement, qu’Intervals.icu refuserait', () => {
    const strength = intervalsAction({ ...base, type: 'strength_lower_body', sportType: 'Strength' })
    expect(strength?.unavailable).toBe(true)
    expect(intervalsAction({ ...base, sportType: 'TrailRun' })?.unavailable).toBeFalsy()
  })
})
