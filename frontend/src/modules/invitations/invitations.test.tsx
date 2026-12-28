import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { invitationTokenFromPath, isInvitationRequestPath } from './invitationApi'
import { invitationNote, readableMoment, requestsSummary } from './invitationText'
import { InvitationLinkPage } from './InvitationLinkPage'
import { InvitationsSection } from './InvitationsSection'
import { RequestInvitationPage } from './RequestInvitationPage'


function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body })
}

const TOKEN = 'abcdefghijklmnopqrstuvwxyz012345'


describe('textes des invitations', () => {
  it('lit le jeton du lien', () => {
    expect(invitationTokenFromPath(`/invitation/${TOKEN}`)).toBe(TOKEN)
    expect(invitationTokenFromPath('/invitation/court')).toBeNull()
    expect(invitationTokenFromPath('/plan')).toBeNull()
  })

  it('reconnaît l’adresse de demande d’invitation du site vitrine', () => {
    expect(isInvitationRequestPath('/invitation')).toBe(true)
    expect(isInvitationRequestPath('/invitation/')).toBe(true)
    expect(isInvitationRequestPath(`/invitation/${TOKEN}`)).toBe(false)
    expect(isInvitationRequestPath('/plan')).toBe(false)
  })

  it('date à l’heure de Paris et résume', () => {
    expect(readableMoment('2026-12-25T08:05:00')).toBe('25 décembre à 09 h 05')
    expect(requestsSummary(0)).toBe('Aucune demande en attente.')
    expect(requestsSummary(2)).toBe('2 demandes attendent ta réponse.')
    expect(invitationNote({
      id: '1', email: 'a@example.test', first_name: '', last_name: '', state: 'pending',
      created_at: '2026-12-25T08:00:00', expires_at: '2027-01-01T08:00:00', used_at: null,
    })).toBe('Valable jusqu’au 1 janvier')
  })
})


describe('RequestInvitationPage', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('envoie la demande puis confirme', async () => {
    const fetchMock = vi.fn(() => jsonResponse({ ok: true }, 202))
    vi.stubGlobal('fetch', fetchMock)
    render(<RequestInvitationPage onBack={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Envoyer ma demande/ }))
    expect(screen.getByRole('alert').textContent).toContain('Prénom et nom obligatoires')
    fireEvent.change(screen.getByLabelText(/Prénom/), { target: { value: 'Alex' } })
    fireEvent.change(screen.getByLabelText(/^Nom/), { target: { value: 'Martin' } })
    fireEvent.change(screen.getByLabelText(/Adresse e-mail/), { target: { value: 'alex@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: /Envoyer ma demande/ }))
    expect(await screen.findByText('Demande envoyée')).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/invitations/request')
    expect(JSON.parse(String(init.body))).toMatchObject({ first_name: 'Alex', email: 'alex@example.test', website: '' })
  })
})


describe('InvitationLinkPage', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('ouvre la création de compte avec l’adresse invitée', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({
      email: 'alex@example.test', first_name: 'Alex', last_name: 'Martin', expires_at: '2027-01-01T08:00:00',
    })))
    render(<InvitationLinkPage token={TOKEN} onBackToLogin={() => {}} onRequestInvitation={() => {}} />)
    expect(await screen.findByText('Rejoindre OpenCoach')).toBeTruthy()
    const email = screen.getByDisplayValue('alex@example.test') as HTMLInputElement
    expect(email.readOnly).toBe(true)
  })

  it('dit qu’un lien périmé ne marche plus', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ detail: 'x' }, 404)))
    const ask = vi.fn()
    render(<InvitationLinkPage token={TOKEN} onBackToLogin={() => {}} onRequestInvitation={ask} />)
    expect(await screen.findByText('Cette invitation n’est plus valable')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Demander une invitation' }))
    expect(ask).toHaveBeenCalled()
  })
})


describe('InvitationsSection', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('liste les demandes et envoie une invitation', async () => {
    const listing = {
      requests: [{
        id: 'r1', first_name: 'Alex', last_name: 'Martin', email: 'alex@example.test', message: 'Je cours en club',
        status: 'pending', created_at: '2026-12-25T08:00:00',
      }],
      invitations: [],
    }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return jsonResponse({
          invitation: {
            id: 'i1', email: 'alex@example.test', first_name: 'Alex', last_name: 'Martin', state: 'pending',
            created_at: '2026-12-25T09:00:00', expires_at: '2027-01-01T09:00:00', used_at: null,
          },
          link: `https://oc.example.test/invitation/${TOKEN}`,
          mail_sent: false,
          mail_error: 'Pas de serveur d’e-mails réglé : copie le lien et envoie-le toi-même.',
        }, 201)
      }
      return jsonResponse(url === '/api/admin/invitations' ? listing : {})
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><InvitationsSection /></ToastProvider>)
    expect(await screen.findByText('1 demande attend ta réponse.', { exact: false })).toBeTruthy()
    fireEvent.click(within(screen.getByRole('region', { name: 'Demandes en attente' })).getByRole('button', { name: /Alex Martin/ }))
    expect(await screen.findByText('Je cours en club')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Envoyer l’invitation/ }))
    expect(await screen.findByText(`https://oc.example.test/invitation/${TOKEN}`)).toBeTruthy()
    expect(screen.getByText(/Pas de serveur d’e-mails réglé/)).toBeTruthy()
    await waitFor(() => {
      const post = fetchMock.mock.calls.find(call => (call[1] as RequestInit | undefined)?.method === 'POST')
      expect(post).toBeTruthy()
      expect(JSON.parse(String((post![1] as RequestInit).body))).toEqual({ request_id: 'r1' })
    })
  })
})
