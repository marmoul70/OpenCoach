import { afterEach, describe, expect, it, vi } from 'vitest'

import { forgetScrollPositions, rememberScroll, restoreScroll } from './scrollMemory'

describe('hauteur des pages', () => {
  afterEach(() => {
    forgetScrollPositions()
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('remet la page à la hauteur où on l’avait laissée', () => {
    window.history.replaceState(null, '', '/activities')
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 640 })
    rememberScroll()
    window.history.replaceState(null, '', '/training')
    window.history.replaceState(null, '', '/activities')
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 3000 })
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(0); return 0 })
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    restoreScroll()
    expect(scroll).toHaveBeenCalledWith({ top: 640, left: 0, behavior: 'auto' })
  })

  it('une page jamais vue commence en haut', () => {
    window.history.replaceState(null, '', '/races')
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    restoreScroll()
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
  })
})
