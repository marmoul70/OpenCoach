import { describe, expect, it } from 'vitest'

import { pageFromLocation, pathForPage, tabForPage } from './routes'

describe('routes', () => {
  it('retrouve chaque écran depuis son adresse', () => {
    expect(pageFromLocation({ pathname: '/', search: '' })).toBe('dashboard')
    expect(pageFromLocation({ pathname: '/profile/sport', search: '' })).toBe('profile-sport')
    expect(pageFromLocation({ pathname: '/races/', search: '' })).toBe('races')
    expect(pageFromLocation({ pathname: '/activities/coros/42', search: '' })).toBe('activities')
    expect(pageFromLocation({ pathname: '/training/abc', search: '' })).toBe('training')
    expect(pageFromLocation({ pathname: '/', search: '?session=abc' })).toBe('training')
    expect(pageFromLocation({ pathname: '/library', search: '?family=easy&session=Footing' })).toBe('library')
    expect(pageFromLocation({ pathname: '/inconnue', search: '' })).toBe('dashboard')
  })

  it('fait l’aller-retour adresse ↔ écran', () => {
    for (const page of ['coach', 'training', 'health', 'settings', 'weather'] as const) {
      expect(pageFromLocation({ pathname: pathForPage(page), search: '' })).toBe(page)
    }
  })

  it('range les écrans secondaires sous leur onglet', () => {
    expect(tabForPage('coach')).toBe('today')
    expect(tabForPage('races')).toBe('plan')
    expect(tabForPage('feeling')).toBe('fitness')
    expect(tabForPage('settings')).toBeNull()
  })
})
