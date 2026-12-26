import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StrengthPage } from './StrengthPage'

const OVERVIEW = {
  history: [{
    key: 'log:1', date: '2026-12-20', title: 'Jambes à la carte', kind: 'carte', session_id: null, minutes: 24, warmup: [],
    exercises: [{ name: 'Squat gobelet', sets: 3, reps: '10', how: 'Descends.', avoid: null }],
  }],
  upcoming: [{
    key: 'session:2', date: '2026-12-28', title: 'Renfo du programme', kind: 'programme', session_id: 's2', minutes: 20, warmup: [], exercises: [],
  }],
  stats: { month: 1, last_30_days: 1, last_done_on: '2026-12-20', weeks: Array.from({ length: 8 }, (_, index) => ({ week_start: `w${index}`, count: index === 7 ? 1 : 0 })) },
}

function mockFetch() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/overview')) return new Response(JSON.stringify(OVERVIEW))
    if (url.includes('/mine')) return new Response(JSON.stringify({ sessions: [], history: [] }))
    return new Response('{}')
  }))
}

describe('StrengthPage', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('montre le mois, l’historique et les séances à venir', async () => {
    mockFetch()
    render(<StrengthPage />)
    expect(await screen.findByText('Jambes à la carte')).toBeTruthy()
    expect(screen.getByText('Renfo du programme')).toBeTruthy()
    expect(screen.getByText(/1 en 30 jours/)).toBeTruthy()
    expect(screen.getByText('Décembre 2026')).toBeTruthy()
    expect(screen.getByText(/Crée une séance puis touche « Garder »/)).toBeTruthy()
  })

  it('ouvre le détail d’une séance faite', async () => {
    mockFetch()
    render(<StrengthPage />)
    fireEvent.click(await screen.findByText('Jambes à la carte'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refaire en séance guidée' })).toBeTruthy())
    expect(screen.getByText('3 × 10')).toBeTruthy()
  })
})
