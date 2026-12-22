import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FormProjectionView } from './FormProjectionCard'
import type { FormProjection } from './formProjectionApi'
import { dayIndex, signed, valueRange } from './formProjectionMath'

function data(): FormProjection {
  const points = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(Date.UTC(2030, 2, 1 + index)).toISOString().slice(0, 10)
    return { day, ctl: 60 + index / 3, atl: 70 - index / 2, tsb: -10 + index, projected: index > 9 }
  })
  return {
    race_id: 'r1', race_name: 'Trail test', race_date: '2030-03-31', primary: true, start_day: '2030-03-10',
    ctl_now: 63, atl_now: 65, tsb_now: -2, ctl_race: 70, atl_race: 55, tsb_race: 15,
    level: 'good', title: 'Frais pour le jour J', text: 'Ta forme de fond passerait de 63 à 70 d’ici là.',
    points, other_races: [], absences: [{ start: '2030-03-15', end: '2030-03-18' }],
  }
}

describe('FormProjectionView', () => {
  it('affiche le verdict, les chiffres du jour J et la légende', () => {
    render(<FormProjectionView data={data()} showRace />)
    expect(screen.getByText('Frais pour le jour J')).toBeTruthy()
    expect(screen.getByText('63 → 70')).toBeTruthy()
    expect(screen.getByText('−2 → +15')).toBeTruthy()
    expect(screen.getAllByText('Fatigue')).toHaveLength(2)
    expect(screen.getByRole('img', { name: /fraîcheur prévue \+15/ })).toBeTruthy()
  })
})

describe('formProjectionMath', () => {
  it('signe la fraîcheur et cale les bornes', () => {
    expect(signed(4.6)).toBe('+5')
    expect(signed(-8.2)).toBe('−8')
    const [low, high] = valueRange(data().points)
    expect(low).toBeLessThan(55)
    expect(high).toBeGreaterThan(69)
    expect(dayIndex(data().points, '2030-03-10')).toBe(9)
  })
})
