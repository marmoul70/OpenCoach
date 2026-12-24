import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { minutesText, nightTitle, share } from './sleepNight'
import { SleepNightCard } from './SleepNightCard'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const NIGHT = {
  day: '2027-03-10',
  main: {
    start: '2027-03-09T22:43:00', end: '2027-03-10T06:13:00', bedtime: '22 h 43', wake: '6 h 13', minutes: 450, asleep_minutes: 447,
    stages: [{ stage: 'awake', start: 0, minutes: 3 }, { stage: 'deep', start: 3, minutes: 120 }, { stage: 'light', start: 123, minutes: 327 }],
    totals: { awake: 3, rem: 0, light: 327, deep: 120 },
  },
  naps: [{ start: '', end: '', bedtime: '13 h 00', wake: '13 h 31', minutes: 31, asleep_minutes: 31, stages: [], totals: { awake: 0, rem: 0, light: 31, deep: 0 } }],
}

describe('SleepNightCard', () => {
  it('écrit les durées et les nuits', () => {
    expect(minutesText(514)).toBe('8 h 34')
    expect(minutesText(45)).toBe('45 min')
    expect(share(120, 447)).toBe('27 %')
    expect(nightTitle('2027-03-10', '2027-03-10')).toBe('Cette nuit')
    expect(nightTitle('2027-03-08', '2027-03-10')).toBe('Nuit du 7 au 8 mars')
    expect(nightTitle('2027-03-01', '2027-03-10')).toBe('Nuit du 28 février au 1 mars')
  })

  it('affiche la nuit et remonte d’une nuit', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(NIGHT) })
    vi.stubGlobal('fetch', fetchMock)
    render(<SleepNightCard />)
    expect((await screen.findAllByText('22 h 43')).length).toBeGreaterThan(0)
    expect(screen.getByText('2 h 00')).toBeTruthy()
    expect(screen.getByText(/Sieste : 13 h 00 – 13 h 31/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Nuit précédente' }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('montre la remarque du coach sur la nuit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ ...NIGHT, remark: 'Nuit hachée : 50 min éveillé au milieu de la nuit.' }) }))
    render(<SleepNightCard />)
    expect(await screen.findByText(/Nuit hachée : 50 min/)).toBeTruthy()
  })
})
