import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { SportWatermark, watermarkFamily } from './SportWatermark'

afterEach(cleanup)

describe('SportWatermark', () => {
  it('choisit le dessin du sport de la séance', () => {
    expect(watermarkFamily({ type: 'threshold', sportType: 'Run' })).toBe('run')
    expect(watermarkFamily({ type: 'long_run', sportType: 'TrailRun' })).toBe('trail')
    expect(watermarkFamily({ type: 'endurance', sportType: 'Ride' })).toBe('bike')
    expect(watermarkFamily({ type: 'strength', sportType: 'Run' })).toBe('strength')
  })

  it('est décoratif et dessine le trait et son écho', () => {
    const { container } = render(<SportWatermark session={{ type: 'easy', sportType: 'Run' }} />)
    const root = container.querySelector('.oc-sport-watermark')
    expect(root?.getAttribute('aria-hidden')).toBe('true')
    expect(root?.querySelectorAll('svg')).toHaveLength(2)
  })
})
