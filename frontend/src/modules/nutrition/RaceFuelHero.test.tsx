import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../races/raceRoute', () => ({ openRacePage: vi.fn() }))

import type { Race } from '../races/types'
import { RaceFuelHero } from './RaceFuelHero'

const race = { id: 'r1', name: 'Trail des Crêtes', date: '2099-06-01', status: 'planned', startTime: '19:30' } as Race

describe('RaceFuelHero', () => {
  afterEach(cleanup)

  it('montre le bilan, la frise et ce qu’il faut emporter', () => {
    render(
      <RaceFuelHero
        race={race}
        details={['Rythme : un gel toutes les 55 min.']}
        fuel={{
          carbs_min_per_hour: 62, carbs_max_per_hour: 62, minutes: 360, carbs_target: 60, sodium_per_hour: 680, sodium_target: 500, fluids_per_hour_ml: 750,
          quantities: [{ name: 'Gel Test', kind: 'gel', count: 6, product_id: 'g' }],
          schedule: [{ minute: 30, kind: 'gel', name: 'Gel Test', caffeine: false }],
          drink_minutes: [], spare_kind: 'gel',
        }}
      />,
    )
    const card = screen.getByRole('region', { name: 'Ravitaillement de ta prochaine course' })
    expect(card.textContent).toContain('objectif 60')
    expect(card.textContent).toContain('4,5 L')
    expect(within(card).getByRole('img', { name: '0:30 : Gel Test' })).toBeTruthy()
    expect(card.textContent).toContain('7 gels (dont 1 de secours)')
    fireEvent.click(screen.getByRole('button', { name: /Le détail du plan/ }))
    expect(screen.getByRole('dialog').textContent).toContain('Rythme : un gel toutes les 55 min.')
  })

  it('sans produits, invite à les ajouter', () => {
    render(<RaceFuelHero race={race} details={[]} fuel={{ carbs_min_per_hour: 60, carbs_max_per_hour: 75, quantities: [] }} />)
    expect(screen.getByText(/Ajoute tes produits de course/)).toBeTruthy()
    expect(screen.getByText('60–75')).toBeTruthy()
  })
})
