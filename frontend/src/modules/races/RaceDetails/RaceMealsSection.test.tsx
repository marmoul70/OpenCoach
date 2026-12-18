import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceMealsSection } from './RaceMealsSection'

function stub() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({
      days_until: 60,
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

  it('ouvre le menu dans un panneau latéral', async () => {
    stub()
    render(<RaceMealsSection raceId="r1" startTime="13:00" />)
    // La carte montre le dernier repas puis le départ ; le détail reste dans le panneau.
    await waitFor(() => expect(screen.getByText('Pâtes d’avant course')).toBeTruthy())
    expect(screen.getByText('Départ')).toBeTruthy()
    expect(screen.getByText('13 h')).toBeTruthy()
    expect(screen.queryByText('Sinon : riz blanc.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Tes repas avant la course/ }))
    expect(screen.getByRole('dialog', { name: 'Tes repas avant la course' })).toBeTruthy()
    expect(screen.getByText(/dernier repas à 9 h/)).toBeTruthy()
    expect(screen.getByText('Sinon : riz blanc.')).toBeTruthy()
  })
})
