import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceMealsSection } from './RaceMealsSection'

function stub(daysUntil: number) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({
      days_until: daysUntil,
      start_assumed: false,
      weight_assumed: false,
      summary: 'Départ à 13 h : dernier repas à 9 h, puis un fruit à 12 h.',
      notes: ['Mange à ta faim.'],
      days: [{
        date: '2027-05-07',
        label: 'Jour de la course',
        advice: 'Simple.',
        meals: [{ time: '09:00', title: 'Pâtes d’avant course', foods: ['100 g de pâtes'], tip: null, swap: 'riz blanc', last_meal: true }],
      }],
    }),
  }))
}

describe('RaceMealsSection', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('reste replié loin de la course et s’ouvre à la demande', async () => {
    stub(60)
    render(<RaceMealsSection raceId="r1" startTime="13:00" />)
    await waitFor(() => expect(screen.getByText(/dernier repas à 9 h/)).toBeTruthy())
    expect(screen.queryByText('100 g de pâtes')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Voir le menu' }))
    expect(screen.getByText('100 g de pâtes')).toBeTruthy()
    expect(screen.getByText('Sinon : riz blanc.')).toBeTruthy()
  })

  it('est déplié la dernière semaine', async () => {
    stub(3)
    render(<RaceMealsSection raceId="r1" />)
    await waitFor(() => expect(screen.getByText('100 g de pâtes')).toBeTruthy())
  })
})
