import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { MonitoringSection } from './MonitoringSection'


function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body })
}

const EMPTY = { heartbeat: { url: null, last_at: null, error: null }, backup: { url: null, last_at: null, error: null } }


describe('MonitoringSection', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('enregistre une adresse puis l’affiche masquée', async () => {
    const saved = {
      ...EMPTY,
      heartbeat: { url: 'https://ping.example.test/…90ab', last_at: '2026-12-25T11:00:00', error: null },
    }
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => jsonResponse(init?.method === 'PUT' ? saved : EMPTY))
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><MonitoringSection /></ToastProvider>)
    expect(await screen.findByText('Être prévenu si OpenCoach s’arrête')).toBeTruthy()
    const save = screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.change(screen.getAllByLabelText(/Adresse de pulsation/)[0], { target: { value: 'https://ping.example.test/abc-90ab' } })
    fireEvent.click(save)
    expect(await screen.findByText('https://ping.example.test/…90ab')).toBeTruthy()
    expect(screen.getByText(/dernière pulsation le 25 décembre à 12 h 00/)).toBeTruthy()
    await waitFor(() => {
      const put = fetchMock.mock.calls.find(call => (call[1] as RequestInit | undefined)?.method === 'PUT')
      expect(put).toBeTruthy()
      expect(JSON.parse(String((put![1] as RequestInit).body))).toEqual({ heartbeat_url: 'https://ping.example.test/abc-90ab' })
    })
  })
})
