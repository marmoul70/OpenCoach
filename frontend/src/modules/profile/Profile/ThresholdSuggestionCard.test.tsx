import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  ThresholdSuggestionCard,
} from './ThresholdSuggestionCard'


const SUGGESTION = {
  lactate_threshold_bpm: 172,
  activity_count: 20,
  current_threshold_bpm: null,
  current_zone_max_bpm: { z1: 131, z2: 149, z3: 157, z4: 168, z5: 174 },
  proposed_zone_max_bpm: { z1: 144, z2: 153, z3: 162, z4: 170, z5: 190 },
  reason: 'Ta montre estime ton seuil lactique à 172 bpm.',
}


beforeEach(() => {
  window.localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => SUGGESTION,
    })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})


describe('ThresholdSuggestionCard', () => {
  it('affiche la proposition et applique sur validation', async () => {
    const onApply = vi.fn(async () => {})
    render(<ThresholdSuggestionCard onApply={onApply} />)

    expect(
      await screen.findByText('Ta montre estime ton seuil lactique à 172 bpm.'),
    ).toBeTruthy()
    expect(screen.getByText('153')).toBeTruthy()

    fireEvent.click(screen.getByText(/Appliquer seuil 172 bpm/))

    await waitFor(() => expect(onApply).toHaveBeenCalledWith(SUGGESTION))
    await waitFor(() =>
      expect(screen.queryByText(/Appliquer seuil/)).toBeNull(),
    )
  })

  it('ne propose plus une valeur refusée', async () => {
    const { unmount } = render(
      <ThresholdSuggestionCard onApply={vi.fn(async () => {})} />,
    )
    fireEvent.click(await screen.findByText('Garder mes valeurs'))
    unmount()

    render(<ThresholdSuggestionCard onApply={vi.fn(async () => {})} />)
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(screen.queryByText(/Appliquer seuil/)).toBeNull()
  })
})
