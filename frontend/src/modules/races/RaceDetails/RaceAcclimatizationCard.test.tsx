import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceAcclimatizationCard } from './RaceAcclimatizationCard'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('RaceAcclimatizationCard', () => {
  it('liste chaleur et altitude, et ouvre le comment faire en panneau', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      items: [
        { kind: 'heat', level: 'hot', title: 'S’habituer à la chaleur', summary: 'Course chaude (31 °C prévus).', status: 'active', start_on: '2027-06-26', stop_on: '2027-07-07', lines: ['5 à 8 sorties faciles au chaud.'] },
        { kind: 'altitude', level: 'high', title: 'Courir en altitude', summary: 'Le parcours monte jusqu’à 2 100 m.', status: null, start_on: null, stop_on: null, lines: ['Arrive la veille.'] },
      ],
    }))))
    render(<RaceAcclimatizationCard raceId="r1" raceName="Course A" />)
    expect(await screen.findByText('S’habituer à la chaleur')).toBeTruthy()
    expect(screen.getByText('En cours')).toBeTruthy()
    expect(screen.getByText('Le parcours monte jusqu’à 2 100 m.')).toBeTruthy()
    expect(screen.queryByText('5 à 8 sorties faciles au chaud.')).toBeNull()
    fireEvent.click(screen.getByText('S’habituer à la chaleur'))
    expect(await screen.findByText('5 à 8 sorties faciles au chaud.')).toBeTruthy()
  })

  it('ne montre rien sans conseil', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items: [] })))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<RaceAcclimatizationCard raceId="r1" raceName="Course A" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
