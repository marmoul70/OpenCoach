import { describe, expect, it } from 'vitest'

import { arcPath, roundedBar, segments, smoothPath } from './paths'

describe('tracés des graphiques', () => {
  it('lisse sans dépasser les points extrêmes', () => {
    const path = smoothPath([[0, 10], [10, 0], [20, 10], [30, 10]])
    const numbers = path.replace(/[MC]/g, ' ').trim().split(/[\s]+/).map(Number)
    const ys = numbers.filter((_, index) => index % 2 === 1)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...ys)).toBeLessThanOrEqual(10)
  })

  it('découpe une série à trous', () => {
    expect(segments([1, 2, null, 3, null, null, 4, 5])).toEqual([
      { start: 0, values: [1, 2] },
      { start: 3, values: [3] },
      { start: 6, values: [4, 5] },
    ])
  })

  it('ne dessine pas de barre vide', () => {
    expect(roundedBar(0, 10, 8, 10)).toBe('')
    expect(roundedBar(0, 2, 8, 10)).toContain('Q')
  })

  it('choisit le grand arc au-delà de 180°', () => {
    expect(arcPath(50, 50, 40, 135, 405)).toContain(' 0 1 1 ')
    expect(arcPath(50, 50, 40, 0, 90)).toContain(' 0 0 1 ')
  })
})
