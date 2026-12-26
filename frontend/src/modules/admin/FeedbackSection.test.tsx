import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { FeedbackSection } from './FeedbackSection'
import { visibleMessages } from './feedbackFilters'
import type { AdminFeedbackMessage } from '../feedback/feedbackApi'

function ok(body: unknown) {
  return { ok: true, status: 200, json: async () => body }
}

const problem: AdminFeedbackMessage = {
  id: 'p1', kind: 'problem', message: 'La carte reste grise', page: '/activities/x', created_at: '2026-12-26T09:00:00',
  reply: null, replied_at: null, author: 'Alex Martin', app_version: '1.105.0', read: false,
}
const idea: AdminFeedbackMessage = { ...problem, id: 'i1', kind: 'idea', message: 'Un thème contrasté', author: 'Sam Essai', read: true }

describe('FeedbackSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('filtre les messages', () => {
    expect(visibleMessages([problem, idea], 'unread')).toEqual([problem])
    expect(visibleMessages([problem, idea], 'idea')).toEqual([idea])
    expect(visibleMessages([problem, idea], 'all')).toHaveLength(2)
  })

  it('ouvre un message, le marque lu et envoie la réponse', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok({ unread: 1, messages: [problem, idea] }))
      .mockResolvedValueOnce(ok({ ...problem, read: true }))
      .mockResolvedValueOnce(ok({ ...problem, read: true, reply: 'Corrigé', replied_at: '2026-12-26T10:00:00' }))
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><FeedbackSection /></ToastProvider>)

    expect(await screen.findByText('1 message à lire.')).toBeTruthy()
    fireEvent.click(screen.getByText('Alex Martin'))
    const panel = await screen.findByRole('dialog')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/admin/feedback/p1/read')
    expect(within(panel).getByText('1.105.0')).toBeTruthy()
    fireEvent.change(within(panel).getByLabelText('Ta réponse'), { target: { value: 'Corrigé' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Envoyer la réponse' }))
    expect(await screen.findByText('Réponse envoyée')).toBeTruthy()
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ reply: 'Corrigé' })
  })
})
