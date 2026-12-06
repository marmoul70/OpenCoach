import {
  cleanup,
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
  WeekOutlookList,
} from './WeekOutlookCard'


afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})


describe('WeekOutlookList', () => {
  it('affiche les éléments du coach', () => {
    render(
      <WeekOutlookList
        items={[
          {
            category: 'key_session',
            title: 'Séance clé',
            message: 'Force en montée, lundi.',
          },
        ]}
      />,
    )

    expect(screen.getByText('Le mot du coach')).toBeTruthy()
    expect(screen.getByText('Force en montée, lundi.')).toBeTruthy()
  })

  it('ne rend rien sans élément', () => {
    const { container } = render(<WeekOutlookList items={[]} />)

    expect(container.innerHTML).toBe('')
  })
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
            message: 'Dimanche : 2 h 30.',
          },
        ],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    render(<WeekOutlookCard weekStart="2026-12-07" />)

    expect(await screen.findByText('Dimanche : 2 h 30.')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/coach/weeks/2026-12-07/outlook',
    )
  })
})
