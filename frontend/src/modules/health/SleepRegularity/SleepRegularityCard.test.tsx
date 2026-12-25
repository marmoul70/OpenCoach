import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SleepRegularityCard } from './SleepRegularityCard'
import { chartDomain, hourLabel, median, wakeDay } from './sleepRegularity'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const nights = Array.from({ length: 8 }, (_, index) => ({
  day: `2027-03-0${index + 1}`, bedtime: '22 h 30', wake: '6 h 30', start: 270 + index * 5, end: 750,
}))

describe('SleepRegularity', () => {
  it('calcule les bornes, les heures et le jour du réveil', () => {
    expect(chartDomain(nights)).toEqual({ top: 240, bottom: 780, ticks: [360, 540, 720] })
    expect(hourLabel(360)).toBe('0 h')
    expect(hourLabel(180)).toBe('21 h')
    expect(median([3, 1, 2, 10])).toBe(2.5)
    expect(wakeDay('2027-03-06')).toEqual({ letter: 'S', weekend: true })
    expect(wakeDay('2027-03-01')).toEqual({ letter: 'L', weekend: false })
  })

  it('affiche le verdict et une barre par nuit', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      level: 'regular', title: 'Horaires réguliers', message: 'D’habitude, tu te couches vers 22 h 30.',
      usual_bedtime: '22 h 30', usual_wake: '6 h 30', bedtime_spread: 10, wake_spread: 5, weekend_shift: null, nights,
    }))))
    const { container } = render(<SleepRegularityCard />)
    expect(await screen.findByText('Tes horaires · horaires réguliers')).toBeTruthy()
    expect(screen.getByText(/tu te couches vers 22 h 30/)).toBeTruthy()
    expect(container.querySelectorAll('rect')).toHaveLength(8)
  })

  it('ne montre rien sans données', async () => {
    const fetchMock = vi.fn(async () => new Response('null'))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<SleepRegularityCard />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
