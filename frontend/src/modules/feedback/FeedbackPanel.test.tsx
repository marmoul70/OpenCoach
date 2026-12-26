import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { FeedbackPanel } from './FeedbackPanel'

function ok(body: unknown, status = 200) {
  return { ok: true, status, json: async () => body }
}

const answered = {
  id: 'm1', kind: 'idea', message: 'Un thème plus contrasté', page: '/settings',
  created_at: '2026-12-20T10:00:00', reply: 'Bonne idée, c’est noté.', replied_at: '2026-12-21T09:00:00',
}

describe('FeedbackPanel', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('envoie un problème avec la page ouverte et montre les réponses', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([answered]))
      .mockResolvedValueOnce(ok({ ...answered, id: 'm2', kind: 'problem', message: 'La carte reste grise', reply: null, replied_at: null }, 201))
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><FeedbackPanel open page="/activities/abc" onClose={() => {}} /></ToastProvider>)

    expect(await screen.findByText('Bonne idée, c’est noté.')).toBeTruthy()
    const send = screen.getByRole('button', { name: 'Envoyer' }) as HTMLButtonElement
    expect(send.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Ton message'), { target: { value: 'La carte reste grise' } })
    fireEvent.click(send)

    expect(await screen.findByText('Message envoyé')).toBeTruthy()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ kind: 'problem', message: 'La carte reste grise', page: '/activities/abc' })
    expect(screen.getByText('Pas encore de réponse.')).toBeTruthy()
  })
})
