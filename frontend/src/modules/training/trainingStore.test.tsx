import {
  act,
  cleanup,
  render,
  waitFor,
} from '@testing-library/react'
import {
  useEffect,
} from 'react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  TrainingProvider,
  useTrainingSessions,
} from './trainingStore'

vi.mock('../../core/training/api', () => ({
  fetchTrainingSessions: vi.fn(async () => []),
  createTrainingSession: vi.fn(),
  updateTrainingSessionActivity: vi.fn(),
  moveTrainingSession: vi.fn(),
  updateTrainingSessionStatus: vi.fn(),
  validateTrainingSession: vi.fn(),
}))

import {
  fetchTrainingSessions,
} from '../../core/training/api'


type Store = ReturnType<typeof useTrainingSessions>

// Au-delà, on considère que le rendu boucle : on lève une erreur
// pour faire échouer le test au lieu de le bloquer indéfiniment.
const MAX_RENDERS = 50


function renderStore(
  onRender: (store: Store) => void,
  effect?: (goToCurrentWeek: () => void) => void,
) {
  let renders = 0

  function Probe() {
    const store = useTrainingSessions()

    renders += 1
    if (renders > MAX_RENDERS) {
      throw new Error('Boucle de rendu détectée')
    }

    onRender(store)

    // Reproduit le Dashboard : un effet dépendant des fonctions
    // de navigation, qui les appelle à chaque exécution.
    const { goToCurrentWeek } = store

    useEffect(() => {
      effect?.(goToCurrentWeek)
    }, [goToCurrentWeek])

    return null
  }

  return render(
    <TrainingProvider>
      <Probe />
    </TrainingProvider>,
  )
}


describe('TrainingProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('charge la semaine courante (lundi → dimanche)', async () => {
    let last: Store | undefined
    renderStore(store => { last = store })

    await waitFor(() => expect(last?.loading).toBe(false))

    expect(last?.weekStart).toBe('2026-11-30')
    expect(last?.weekEnd).toBe('2026-12-06')
    expect(fetchTrainingSessions).toHaveBeenCalledWith(
      '2026-11-30',
      '2026-12-06',
    )
  })

  it('ne boucle pas quand un effet appelle goToCurrentWeek', async () => {
    let renders = 0
    let last: Store | undefined

    renderStore(
      store => {
        renders += 1
        last = store
      },
      goToCurrentWeek => goToCurrentWeek(),
    )

    await waitFor(() => expect(last?.loading).toBe(false))
    const settled = renders

    // Laisse passer d'éventuels rendus supplémentaires.
    await act(async () => {
      await Promise.resolve()
    })

    expect(renders).toBe(settled)
    expect(renders).toBeLessThan(10)
    expect(fetchTrainingSessions).toHaveBeenCalledTimes(1)
  })

  it('garde des fonctions de navigation stables entre les rendus', async () => {
    const stores: Store[] = []
    renderStore(store => { stores.push(store) })

    await waitFor(() =>
      expect(stores.at(-1)?.loading).toBe(false),
    )

    const first = stores[0]
    const latest = stores.at(-1)!

    expect(stores.length).toBeGreaterThan(1)
    expect(latest.goToCurrentWeek).toBe(first.goToCurrentWeek)
    expect(latest.goToDate).toBe(first.goToDate)
    expect(latest.goToPreviousWeek).toBe(first.goToPreviousWeek)
    expect(latest.goToNextWeek).toBe(first.goToNextWeek)
  })

  it('navigue vers une date et ignore une date invalide', async () => {
    let last: Store | undefined
    renderStore(store => { last = store })
    await waitFor(() => expect(last?.loading).toBe(false))

    act(() => last!.goToDate('2027-01-14'))
    await waitFor(() => expect(last?.weekStart).toBe('2027-01-11'))
    expect(last?.weekEnd).toBe('2027-01-17')

    act(() => last!.goToDate('pas-une-date'))
    expect(last?.weekStart).toBe('2027-01-11')

    act(() => last!.goToPreviousWeek())
    await waitFor(() => expect(last?.weekStart).toBe('2027-01-04'))
  })
})
