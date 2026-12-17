import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  WeekOutlookCard,
} from './WeekOutlookCard'


afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})


describe('WeekOutlookCard', () => {
  it('charge la lecture de la semaine', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        items: [
          {
            category: 'long_run',
            title: 'Sortie longue',
            message: 'Dimanche : 2 h 30, plus longue que la précédente.',
          },
        ],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    render(<WeekOutlookCard weekStart="2026-12-07" />)

    // Une ligne dans la page, le message entier dans le panneau.
    fireEvent.click(await screen.findByRole('button', { name: /Le mot du coach.*Sortie longue : Dimanche/ }))
    expect(screen.getByText('Dimanche : 2 h 30, plus longue que la précédente.')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/coach/weeks/2026-12-07/outlook',
    )
  })

  it('ne rend rien sans élément', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ items: [] }) }))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<WeekOutlookCard weekStart="2026-12-07" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.innerHTML).toBe('')
  })
})
