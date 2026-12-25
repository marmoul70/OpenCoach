import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { registerText } from '../admin/legalRegister'
import { privacySections, termsSections } from './legalContent'
import { legalPageFromPath } from './legalRoute'
import { TermsGate } from './TermsGate'

const INFO = { controller_name: 'Alex Martin', contact_email: 'alex@example.test', version: 1, updated_on: '2026-12-25' }

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('textes', () => {
  it('nomme le responsable, ou un repli neutre', () => {
    expect(JSON.stringify(privacySections(INFO))).toContain('Alex Martin')
    expect(JSON.stringify(termsSections({ ...INFO, controller_name: '' }))).toContain('l’administrateur de ce serveur')
    expect(registerText(INFO)).toContain('alex@example.test')
  })

  it('reconnaît les adresses des pages', () => {
    expect(legalPageFromPath('/legal/privacy')).toBe('privacy')
    expect(legalPageFromPath('/legal/terms/')).toBe('terms')
    expect(legalPageFromPath('/plan')).toBeNull()
  })
})

describe('TermsGate', () => {
  it('laisse passer un compte qui a accepté', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: 1, accepted_version: 1, accepted_at: 'x', accepted: true }))))
    render(<ToastProvider><TermsGate><p>Appli</p></TermsGate></ToastProvider>)
    expect(await screen.findByText('Appli')).toBeTruthy()
  })

  it('demande d’accepter, puis laisse passer', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const accepted = init?.method === 'POST'
      return new Response(JSON.stringify({ version: 1, accepted_version: accepted ? 1 : null, accepted_at: null, accepted }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><TermsGate><p>Appli</p></TermsGate></ToastProvider>)
    const button = await screen.findByRole('button', { name: 'Continuer' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(button)
    expect(await screen.findByText('Appli')).toBeTruthy()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/account/terms', expect.objectContaining({ method: 'POST' })))
  })

  it('ne bloque pas si le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('hors ligne') }))
    render(<ToastProvider><TermsGate><p>Appli</p></TermsGate></ToastProvider>)
    expect(await screen.findByText('Appli')).toBeTruthy()
  })
})
