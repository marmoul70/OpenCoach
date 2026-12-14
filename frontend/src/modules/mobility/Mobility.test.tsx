import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MobilityRow } from './MobilityRow'
import type { MobilityWeek } from './mobilityApi'

const week: MobilityWeek = {
  change_seconds: 10,
  routines: [
    {
      key: 'legs', name: 'Souplesse jambes', focus: 'Mollets.', minutes: 2,
      exercises: [
        { name: 'Mollet', sets: 1, reps: '30 s par jambe', how: 'Talon au sol.', avoid: null },
        { name: 'Dos', sets: 1, reps: '40 s', how: 'Front vers le sol.', avoid: null },
      ],
    },
    { key: 'evening', name: 'Détente', focus: 'Doux.', minutes: 6, exercises: [{ name: 'Jambes au mur', sets: 1, reps: '90 s', how: null, avoid: null }] },
  ],
  suggestions: [{ date: '2026-03-02', routine: 'legs', reason: 'Pas de séance ce jour-là.' }],
  done: [{ date: '2026-03-04', routine: 'evening' }],
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000 + 250) })

describe('Souplesse', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('n’affiche rien un jour sans proposition', () => {
    const { container } = render(<MobilityRow week={week} date="2026-03-03" />)
    expect(container.innerHTML).toBe('')
  })

  it('indique une séance faite', () => {
    render(<MobilityRow week={week} date="2026-03-04" />)
    expect(screen.getByRole('button', { name: /Détente.*Faite/ })).toBeTruthy()
  })

  it('enchaîne les étirements tout seul puis note la séance', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    render(<MobilityRow week={week} date="2026-03-02" />)
    click(/Souplesse jambes/)
    expect(screen.getByText('Pas de séance ce jour-là.')).toBeTruthy()
    click('Commencer')
    expect(screen.getByText('Premier côté')).toBeTruthy()
    click('Démarrer le chrono')
    wait(30)
    expect(screen.getByText('Change de côté')).toBeTruthy()
    wait(10)
    expect(screen.getByText('Deuxième côté')).toBeTruthy()
    wait(30)
    expect(screen.getByText('Mets-toi en place')).toBeTruthy()
    click('Je suis en place')
    expect(screen.getByRole('timer').textContent).toBe('0:40')
    wait(40)
    await act(async () => { click('Marquer comme faite') })
    expect(fetchMock).toHaveBeenCalledWith('/api/coach/mobility/done', expect.objectContaining({ method: 'POST', body: '{"routine":"legs"}' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
