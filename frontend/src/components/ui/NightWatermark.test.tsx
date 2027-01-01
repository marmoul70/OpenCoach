import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { motifLines, NIGHT_MOTIFS } from './nightMotifs'
import { NightWatermark } from './NightWatermark'

describe('Filigranes des cartes foncées', () => {
  it.each(NIGHT_MOTIFS)('« %s » se dessine sans valeur cassée', (motif) => {
    const lines = motifLines(motif)
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(line.d).toMatch(/^M/)
      expect(line.d).not.toMatch(/NaN|undefined|Infinity/)
      expect(line.opacity).toBeGreaterThan(0)
    }
  })

  it('reste décoratif : rien n’est lu par un lecteur d’écran', () => {
    const { container } = render(<NightWatermark motif="contours" />)
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
