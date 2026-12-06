import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  WeeklyVolumeBanner,
} from './WeeklyVolumeBanner'

vi.mock('./weeklyVolumeApi', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('./weeklyVolumeApi')>()

  return {
    ...original,
    fetchWeeklyVolume: vi.fn(),
    decideWeeklyVolume: vi.fn(),
  }
})

import {
  decideWeeklyVolume,
  fetchWeeklyVolume,
} from './weeklyVolumeApi'

import type {
  WeeklyVolume,
} from './weeklyVolumeApi'


function volume(
  overrides: Partial<WeeklyVolume> = {},
): WeeklyVolume {
  return {
    weekStart: '2027-01-04',
    declaredMinutes: 300,
    plannedMinutes: 400,
    longRunMinutes: 200,
    overrunMinutes: 100,
    overrun: true,
    decision: null,
    requiresDecision: true,
    message: null,
    ...overrides,
  }
}


afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})


describe('WeeklyVolumeBanner', () => {
  it('propose de valider ou de réduire une semaine chargée', async () => {
    vi.mocked(fetchWeeklyVolume).mockResolvedValue(volume())

    render(
      <WeeklyVolumeBanner
        weekStart="2027-01-04"
        editable
        onWeekChanged={vi.fn()}
      />,
    )

    expect(
      await screen.findByText(/6 h 40 prévues/),
    ).toBeTruthy()
    expect(screen.getByText('Je valide')).toBeTruthy()
    expect(screen.getByText('Réduire à 5 h')).toBeTruthy()
  })

  it('régénère la semaine quand l\'athlète la réduit', async () => {
    vi.mocked(fetchWeeklyVolume).mockResolvedValue(volume())
    vi.mocked(decideWeeklyVolume).mockResolvedValue(
      volume({
        plannedMinutes: 300,
        overrun: false,
        overrunMinutes: 0,
        decision: 'reduced',
        requiresDecision: false,
      }),
    )
    const onWeekChanged = vi.fn()

    render(
      <WeeklyVolumeBanner
        weekStart="2027-01-04"
        editable
        onWeekChanged={onWeekChanged}
      />,
    )

    fireEvent.click(
      await screen.findByText('Réduire à 5 h'),
    )

    await waitFor(() => {
      expect(onWeekChanged).toHaveBeenCalledTimes(1)
    })
    expect(decideWeeklyVolume).toHaveBeenCalledWith(
      '2027-01-04',
      'reduced',
    )
    expect(
      await screen.findByText(/Semaine réduite à ta demande/),
    ).toBeTruthy()
  })

  it('ne propose rien sans dépassement', async () => {
    vi.mocked(fetchWeeklyVolume).mockResolvedValue(
      volume({
        plannedMinutes: 280,
        overrun: false,
        overrunMinutes: 0,
        requiresDecision: false,
      }),
    )

    const { container } = render(
      <WeeklyVolumeBanner
        weekStart="2027-01-04"
        editable
        onWeekChanged={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(fetchWeeklyVolume).toHaveBeenCalled()
    })
    expect(container.textContent).toBe('')
  })

  it('affiche seulement l\'information pour une semaine passée', async () => {
    vi.mocked(fetchWeeklyVolume).mockResolvedValue(volume())

    render(
      <WeeklyVolumeBanner
        weekStart="2027-01-04"
        editable={false}
        onWeekChanged={vi.fn()}
      />,
    )

    expect(
      await screen.findByText(/Grosse semaine/),
    ).toBeTruthy()
    expect(screen.queryByText('Je valide')).toBeNull()
  })
})
