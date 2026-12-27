import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BackToTop } from './BackToTop'
import { shouldShowBackToTop } from './backToTop'


describe('BackToTop', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.scrollY = 0
  })

  it('n’apparaît qu’après plus d’un écran défilé', () => {
    expect(shouldShowBackToTop(0, 800)).toBe(false)
    expect(shouldShowBackToTop(900, 800)).toBe(false)
    expect(shouldShowBackToTop(1000, 800)).toBe(true)
  })

  it('remonte en haut de la page', () => {
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(0); return 1 })
    render(<BackToTop />)
    const button = screen.getByLabelText('Remonter en haut de la page')
    expect(button.getAttribute('aria-hidden')).toBe('true')
    act(() => {
      window.scrollY = 5000
      window.dispatchEvent(new Event('scroll'))
    })
    expect(button.getAttribute('aria-hidden')).toBe('false')
    fireEvent.click(button)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
  })
})
