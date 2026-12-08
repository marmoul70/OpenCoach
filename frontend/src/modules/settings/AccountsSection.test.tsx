import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountsSection } from './AccountsSection'
import type { AdminAccount } from './AccountsSection/accountsApi'

const admin: AdminAccount = {
  id: 'a1', username: 'ada.admin', email: 'ada@example.test', first_name: 'Ada', last_name: 'Admin',
  active: true, is_admin: true, is_self: true, created_at: '2026-11-01T10:00:00', last_login_at: '2026-12-08T07:00:00',
}
const member: AdminAccount = {
  ...admin, id: 'm1', username: 'mona.membre', email: 'mona@example.test', first_name: 'Mona', last_name: 'Membre',
  is_admin: false, is_self: false, last_login_at: null,
}

function ok(body: unknown) {
  return { ok: true, json: async () => body }
}

describe('AccountsSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('liste les comptes et désactive un membre', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([admin, member]))
      .mockResolvedValueOnce(ok({ ...member, active: false }))
      .mockResolvedValueOnce(ok([admin, { ...member, active: false }]))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<AccountsSection />)

    expect(await screen.findByText('Mona Membre')).toBeTruthy()
    expect(screen.getByText('Toi')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Désactiver' })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Désactiver' }))

    expect(await screen.findByText('Compte de Mona Membre désactivé.')).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/admin/accounts/m1')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ active: false })
    await waitFor(() => expect(screen.getByText('Désactivé')).toBeTruthy())
  })

  it('crée un compte et affiche son identifiant', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([admin]))
      .mockResolvedValueOnce(ok({ username: 'leo.martin', email: 'leo@example.test' }))
      .mockResolvedValueOnce(ok([admin]))
    vi.stubGlobal('fetch', fetchMock)

    render(<AccountsSection />)
    await screen.findByText('Ada Admin')

    fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Léo' } })
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Martin' } })
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'leo@example.test' } })
    fireEvent.change(screen.getByLabelText('PIN provisoire (6 chiffres)'), { target: { value: '12a3456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))

    expect(await screen.findByText(/Identifiant de connexion : leo.martin/)).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/register')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      first_name: 'Léo', last_name: 'Martin', email: 'leo@example.test', pin: '123456',
    })
  })
})
