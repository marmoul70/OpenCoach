import { describe, expect, it } from 'vitest'
import { startSteps } from './startSteps'

describe('Pour bien démarrer', () => {
  it('liste les quatre réglages d’un compte neuf', () => {
    const steps = startSteps({ programme: 'incomplete_profile', watchLinked: false, raceCount: 0 })
    expect(steps?.map(step => [step.key, step.done])).toEqual([['profile', false], ['watch', false], ['race', false], ['programme', false]])
  })
  it('disparaît quand tout est fait', () => {
    expect(startSteps({ programme: 'ready', watchLinked: true, raceCount: 2 })).toBeNull()
  })
  it('ne s’affiche pas si un état est illisible', () => {
    expect(startSteps({ programme: null, watchLinked: false, raceCount: 0 })).toBeNull()
    expect(startSteps({ programme: 'missing', watchLinked: null, raceCount: 0 })).toBeNull()
  })
  it('profil fait, programme à créer', () => {
    const steps = startSteps({ programme: 'missing', watchLinked: true, raceCount: 1 })
    expect(steps?.filter(step => !step.done).map(step => step.key)).toEqual(['programme'])
  })
})
