import { afterEach, describe, expect, it, vi } from 'vitest'

import { isViewportStuck, registerViewportGuard } from './viewportGuard'

describe('viewportGuard', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('ne confond pas un zoom volontaire avec un décalage resté après le clavier', () => {
    expect(isViewportStuck({ offsetTop: 40, scale: 1 })).toBe(true)
    expect(isViewportStuck({ offsetTop: 40, scale: 1.6 })).toBe(false)
    expect(isViewportStuck({ offsetTop: 0, scale: 1 })).toBe(false)
  })

  it('recale la page après la saisie, pas en passant au champ suivant', () => {
    vi.useFakeTimers()
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('visualViewport', { offsetTop: 40, scale: 1 })
    document.body.innerHTML = '<input id="a"><input id="b">'
    const field = (id: string) => document.getElementById(id) as HTMLInputElement
    registerViewportGuard()

    field('a').focus()
    field('b').focus()
    vi.advanceTimersByTime(400)
    expect(scrollTo).not.toHaveBeenCalled()

    field('b').blur()
    vi.advanceTimersByTime(400)
    expect(scrollTo).toHaveBeenCalled()
  })
})
