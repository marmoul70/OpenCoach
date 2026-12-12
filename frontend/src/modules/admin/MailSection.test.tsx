import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MailSection } from './MailSection'
import type { MailSettings } from './mailApi'


const stored: MailSettings = {
  source: 'database', host: 'smtp.example.test', port: 587, security: 'starttls', username: 'eva',
  password_set: true, from_email: 'coach@example.test', from_name: 'OpenCoach', admin_email: 'admin@example.test',
}

function ok(body: unknown) {
  return { ok: true, json: async () => body }
}


describe('MailSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('enregistre sans renvoyer de mot de passe et bloque le test tant que ce n’est pas enregistré', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok(stored))
      .mockResolvedValueOnce(ok({ ...stored, security: 'ssl', port: 465 }))
    vi.stubGlobal('fetch', fetchMock)
    render(<MailSection />)

    const security = await screen.findByLabelText('Sécurité')
    const testButton = screen.getByRole('button', { name: 'Envoyer un test' }) as HTMLButtonElement
    expect(testButton.disabled).toBe(false)
    fireEvent.change(security, { target: { value: 'ssl' } })
    expect((screen.getByLabelText('Port') as HTMLInputElement).value).toBe('465')
    expect(testButton.disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/Serveur d’e-mails enregistré/)).toBeTruthy()
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      host: 'smtp.example.test', port: 465, security: 'ssl', username: 'eva', password: '',
      from_email: 'coach@example.test', from_name: 'OpenCoach',
    })
    expect(testButton.disabled).toBe(false)
  })

  it('redemande le mot de passe quand le serveur change', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(ok(stored)))
    render(<MailSection />)
    const password = await screen.findByLabelText('Mot de passe ou clé SMTP') as HTMLInputElement
    expect(password.required).toBe(false)
    fireEvent.change(screen.getByLabelText('Serveur SMTP'), { target: { value: 'autre.example.test' } })
    expect(password.required).toBe(true)
  })

  it('affiche la cause d’un test refusé', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok(stored))
      .mockResolvedValueOnce({ ok: false, json: async () => ({ detail: 'Le serveur refuse l\'identifiant ou le mot de passe.' }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<MailSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer un test' }))
    expect((await screen.findByRole('alert')).textContent).toContain('refuse l\'identifiant')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ recipient: 'admin@example.test' })
  })
})
