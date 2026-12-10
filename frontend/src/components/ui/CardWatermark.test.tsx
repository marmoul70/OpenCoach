import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { CardWatermark } from './CardWatermark'
import { normalizeProfile, smoothPath } from './cardWatermarkPaths'


afterEach(cleanup)


describe('CardWatermark', () => {
  it('dessine des ondes décoratives, masquées aux lecteurs d’écran', () => {
    const { container } = render(<CardWatermark variant="waves" rhythm="lively" />)
    const svg = container.querySelector('svg')

    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.dataset.watermark).toBe('waves')
    expect(svg?.querySelectorAll('path')).toHaveLength(16)
  })

  it('dessine des strates dont la crête de devant suit le profil', () => {
    const { container } = render(<CardWatermark variant="strata" profile={[300, 420, 380, 650, 500]} />)
    const paths = container.querySelectorAll('path')

    expect(paths).toHaveLength(9)
    // La crête de devant part du bas du dessin (altitude la plus basse).
    expect(paths[paths.length - 1].getAttribute('d')).toMatch(/^M-10 210 /)
  })
})


describe('normalizeProfile', () => {
  it('ramène le profil à 48 points entre 0 et 70', () => {
    const values = normalizeProfile([100, 200, 150])

    expect(values).toHaveLength(48)
    expect(Math.min(...values!)).toBe(0)
    expect(Math.max(...values!)).toBeGreaterThan(60)
    expect(Math.max(...values!)).toBeLessThanOrEqual(70)
  })

  it('refuse un profil trop court', () => {
    expect(normalizeProfile([100])).toBeNull()
  })
})


describe('smoothPath', () => {
  it('passe par chaque point avec des courbes de Bézier', () => {
    expect(smoothPath([[0, 0], [10, 10], [20, 0]])).toBe('M0 0 C1.7 1.7 6.7 10 10 10 C13.3 10 18.3 1.7 20 0')
  })
})
