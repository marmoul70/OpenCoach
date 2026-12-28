import { describe, expect, it } from 'vitest'
import { plannedSteps, validationTitle } from './validationSteps'

describe('plannedSteps', () => {
  it('annonce l’échauffement, la montre et le GPX quand COROS est relié', () => {
    expect(plannedSteps(25, true).map(step => step.key)).toEqual(['warmup', 'watch', 'route', 'gpx'])
  })

  it('sans montre ni échauffement : seulement le parcours', () => {
    expect(plannedSteps(null, false).map(step => step.key)).toEqual(['route'])
  })
})

describe('validationTitle', () => {
  it('suit l’avancement', () => {
    expect(validationTitle([{ key: 'route', status: 'pending', text: '' }])).toBe('Validation en cours…')
    expect(validationTitle([{ key: 'route', status: 'ok', text: '' }, { key: 'gpx', status: 'skipped', text: '' }])).toBe('Séance et parcours prêts')
    expect(validationTitle([{ key: 'route', status: 'ok', text: '' }, { key: 'gpx', status: 'error', text: '' }])).toBe('Presque fini')
  })
})
