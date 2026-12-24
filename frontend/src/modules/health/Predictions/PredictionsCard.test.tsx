import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { changeText, chartDomain, isProgress, raceTime } from './predictions'
import { PredictionsCard } from './PredictionsCard'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('PredictionsCard', () => {
  it('écrit les temps comme sur une course', () => {
    expect(raceTime(1360)).toBe('22:40')
    expect(raceTime(6348)).toBe('1:45:48')
    expect(changeText(-25)).toBe('−25 s')
    expect(changeText(65)).toBe('+1 min 05')
    expect(changeText(1)).toBe('=')
    expect(isProgress('10k', -11)).toBe(false)
    expect(isProgress('10k', -25)).toBe(true)
    expect(chartDomain('10k', [2829, 2840])).toEqual([2794.5, 2874.5])
  })

  it('affiche chaque distance, son écart, et change la courbe au toucher', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({
      points: [
        { day: '2027-01-04', '5k': 1400, '10k': 2900 },
        { day: '2027-02-01', '5k': 1375, '10k': 2850 },
      ],
      message: 'Ton 10 km prédit a gagné 50 s depuis le 4 janvier : ta forme progresse.',
    }) }))
    render(<PredictionsCard />)
    expect(await screen.findByText(/ta forme progresse/)).toBeTruthy()
    expect(screen.getAllByText('47:30').length).toBeGreaterThan(0)
    expect(screen.getAllByText('−50 s').length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: 'Temps prédit sur 10 km, jour par jour' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /5 km/ }))
    expect(screen.getByRole('img', { name: 'Temps prédit sur 5 km, jour par jour' })).toBeTruthy()
  })
})
