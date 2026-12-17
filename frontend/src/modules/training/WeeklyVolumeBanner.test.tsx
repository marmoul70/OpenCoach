import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./weeklyVolumeApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('./weeklyVolumeApi')>(),
  fetchWeeklyVolume: vi.fn(),
  decideWeeklyVolume: vi.fn(),
}))

import { WeeklyVolumeBanner } from './WeeklyVolumeBanner'
import { decideWeeklyVolume, fetchWeeklyVolume, timeChoices } from './weeklyVolumeApi'
import type { WeeklyVolume } from './weeklyVolumeApi'


const volume = (overrides: Partial<WeeklyVolume> = {}): WeeklyVolume => ({
  weekStart: '2027-01-04', declaredMinutes: 300, plannedMinutes: 400, longRunMinutes: 200,
  overrunMinutes: 100, overrun: true, decision: null, doneMinutes: 0, hasPlan: true, message: null,
  ...overrides,
})

function show(value: WeeklyVolume, editable = true) {
  vi.mocked(fetchWeeklyVolume).mockResolvedValue(value)
  const onWeekChanged = vi.fn()
  const view = render(<WeeklyVolumeBanner weekStart="2027-01-04" editable={editable} onWeekChanged={onWeekChanged}>À venir</WeeklyVolumeBanner>)
  return { ...view, onWeekChanged }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('WeeklyVolumeBanner', () => {
  it('annonce une grosse semaine sans demander de validation', async () => {
    show(volume())
    expect(await screen.findByText(/Grosse semaine : 6 h 40/)).toBeTruthy()
    expect(screen.queryByText(/valide/i)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('refait la semaine avec le temps choisi', async () => {
    vi.mocked(decideWeeklyVolume).mockResolvedValue(volume({ plannedMinutes: 240, overrun: false, decision: 'reduced' }))
    const { onWeekChanged } = show(volume())
    fireEvent.click(await screen.findByText('Moins de temps ?'))
    fireEvent.click(screen.getByRole('button', { name: '4 h' }))
    await waitFor(() => expect(onWeekChanged).toHaveBeenCalledTimes(1))
    expect(decideWeeklyVolume).toHaveBeenCalledWith('2027-01-04', 'reduced', 240)
    expect(await screen.findByText(/adaptée à ton temps : 4 h/)).toBeTruthy()
  })

  it('remet le programme complet', async () => {
    vi.mocked(decideWeeklyVolume).mockResolvedValue(volume())
    const { onWeekChanged } = show(volume({ decision: 'reduced', plannedMinutes: 240, overrun: false }))
    fireEvent.click(await screen.findByText('Remettre le programme complet'))
    await waitFor(() => expect(onWeekChanged).toHaveBeenCalled())
    expect(decideWeeklyVolume).toHaveBeenCalledWith('2027-01-04', 'full', undefined)
  })

  it('reste utilisable pour une semaine ordinaire', async () => {
    show(volume({ plannedMinutes: 280, overrun: false }))
    expect(await screen.findByText('Moins de temps ?')).toBeTruthy()
    expect(screen.queryByText(/Grosse semaine/)).toBeNull()
  })

  it('ne propose rien pour une semaine passée ou sans programme', async () => {
    show(volume(), false)
    expect(await screen.findByText(/Grosse semaine/)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    cleanup()
    const { container } = show(volume({ hasPlan: false, plannedMinutes: 200, overrun: false }))
    await waitFor(() => expect(fetchWeeklyVolume).toHaveBeenCalledTimes(2))
    expect(container.textContent).toBe('À venir')
  })

  it('propose des durées sous le programme et pas encore faites', () => {
    expect(timeChoices(volume({ plannedMinutes: 370 }))).toEqual([300, 240, 180, 120])
    expect(timeChoices(volume({ plannedMinutes: 370, doneMinutes: 170 }))).toEqual([300, 240])
    expect(timeChoices(volume({ plannedMinutes: 60 }))).toEqual([])
  })
})
