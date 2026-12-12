import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('../../components/ui/ToastProvider', () => ({ useToast: () => ({ toast }) }))

import { JournalSection } from './JournalSection'
import type { Problem } from './problemsApi'


const PROBLEM: Problem = {
  id: 'p1',
  source: 'task',
  level: 'error',
  title: 'Synchronisation COROS en échec',
  location: 'Synchronisation COROS',
  detail: 'Traceback complet',
  version: '1.0.0',
  occurrences: 3,
  first_seen_at: '2026-12-12T08:00:00Z',
  last_seen_at: '2026-12-12T18:00:00Z',
  resolved: false,
}


describe('JournalSection', () => {
  let problems: Problem[]
  const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())

  beforeEach(() => {
    problems = [PROBLEM]
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    vi.stubGlobal('fetch', vi.fn((_url: string, options?: RequestInit) => {
      if (options?.method) problems = []
      return Promise.resolve({
        ok: true,
        json: async () => ({ open_count: problems.length, resolved_count: 1 - problems.length, problems }),
      })
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('affiche un problème regroupé et le copie avec son détail', async () => {
    render(<JournalSection />)
    expect(await screen.findByText('Synchronisation COROS en échec')).toBeTruthy()
    expect(screen.getByText(/3 fois/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Copier pour Claude' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Copié' })))
    const text = writeText.mock.calls[0][0]
    expect(text).toContain('[Erreur · Tâche automatique] Synchronisation COROS en échec')
    expect(text).toContain('Traceback complet')
  })

  it('marque un problème comme traité', async () => {
    render(<JournalSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Marquer traité' }))
    expect(await screen.findByText('Aucun problème à traiter.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledWith('/api/admin/problems/p1', expect.objectContaining({ method: 'PUT' }))
  })
})
