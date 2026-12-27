import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { TimeTrialCard } from './TimeTrialCard'

afterEach(cleanup)

describe('TimeTrialCard', () => {
  it('compte les tours de piste selon la distance', () => {
    render(<TimeTrialCard distanceKm={10} />)
    expect(screen.getByText(/25 tours de 400 m/)).toBeTruthy()
    expect(screen.getByText(/10 km à fond/)).toBeTruthy()
  })
})
