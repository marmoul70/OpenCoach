import { describe, expect, it } from 'vitest'

import { isBackSwipe, isInstalledOnPhone, pullOffset, pullReady } from './appGestures'

const media = (matches: Record<string, boolean>) => (query: string) => ({ matches: matches[query] ?? false })

describe('gestes de l’application installée', () => {
  it('seulement installée sur un écran tactile', () => {
    const nav = { standalone: true } as Navigator & { standalone?: boolean }
    expect(isInstalledOnPhone(nav, media({ '(pointer: coarse)': true }))).toBe(true)
    expect(isInstalledOnPhone(nav, media({}))).toBe(false)
    expect(isInstalledOnPhone({} as Navigator, media({ '(pointer: coarse)': true }))).toBe(false)
  })

  it('tirer : résistance, puis prêt au-delà du seuil', () => {
    expect(pullOffset(-10)).toBe(0)
    expect(pullOffset(60)).toBe(30)
    expect(pullOffset(1000)).toBe(96)
    expect(pullReady(100)).toBe(false)
    expect(pullReady(140)).toBe(true)
  })

  it('retour : glissement franc et presque horizontal', () => {
    expect(isBackSwipe(120, 20)).toBe(true)
    expect(isBackSwipe(60, 0)).toBe(false)
    expect(isBackSwipe(120, 100)).toBe(false)
  })
})
