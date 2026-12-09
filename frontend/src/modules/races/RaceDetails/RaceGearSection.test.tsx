import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceGearSection } from './RaceGearSection'

describe('RaceGearSection', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('coche le matériel possédé et compte ce qui manque', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        duration_minutes: 390,
        weather_used: false,
        items: [
          { category: 'trail_shoes', label: 'Chaussures de trail', level: 'essential', reason: 'Accroche.', often_mandatory: false, owned: ['Hoka Speedgoat'] },
          { category: 'waterproof_jacket', label: 'Veste imperméable', level: 'essential', reason: 'Météo.', often_mandatory: true, owned: [] },
          { category: 'microspikes', label: 'Chaînes ou crampons', level: 'useful', reason: 'Neige.', often_mandatory: false, owned: [] },
        ],
      }),
    }))
    render(<RaceGearSection raceId="r1" />)
    await waitFor(() => expect(screen.getByRole('region', { name: 'Matériel conseillé' })).toBeTruthy())
    expect(screen.getByText(/1 élément à prévoir/)).toBeTruthy()
    expect(screen.getByText(/Hoka Speedgoat/)).toBeTruthy()
    expect(screen.getByText('souvent obligatoire')).toBeTruthy()
    expect(screen.getByText(/règlement de la course fait foi/)).toBeTruthy()
    expect(screen.getAllByLabelText('Possédé')).toHaveLength(1)
  })
})
