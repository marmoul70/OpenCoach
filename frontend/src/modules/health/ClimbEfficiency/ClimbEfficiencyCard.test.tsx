import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ClimbEfficiencyCard } from './ClimbEfficiencyCard'

function mockResponse(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

const forecasts = [5, 8, 12].flatMap(grade => (['z2', 'z3', 'z4'] as const).map((zone, index) => ({
  grade_percent: grade, zone, heart_rate: 153 + index * 8, vertical_m_per_hour: 400 + grade * 20 + index * 40,
})))

describe('ClimbEfficiencyCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche la prévision par pente et par zone, et l’évolution', async () => {
    mockResponse({ available: true, outings: 21, segments: 189, forecasts, trend: 'better', change_percent: 8, recent_outings: 4, message: 'Tu montes 8 % plus vite.' })
    render(<ClimbEfficiencyCard />)
    expect(await screen.findByText('Tu montes 8 % plus vite.')).toBeTruthy()
    expect(screen.getByRole('table', { name: /Vitesse de montée prévue/ })).toBeTruthy()
    expect(screen.getByRole('rowheader', { name: '8 %' })).toBeTruthy()
    expect(screen.getByText('600')).toBeTruthy()
  })

  it('ne montre rien sans assez de montées', async () => {
    mockResponse({ available: false })
    const { container } = render(<ClimbEfficiencyCard />)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(container.innerHTML).toBe('')
  })
})
