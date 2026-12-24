import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

    render(<AccountsSection />)

    expect(await screen.findByText('Mona Membre')).toBeTruthy()
    expect(screen.getByText('Toi')).toBeTruthy()
    // Un seul menu : pas d'actions sur son propre compte.
    expect(screen.getAllByRole('button', { name: /^Options : compte/ })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /^Options : compte/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Désactiver/ }))
    // Fenêtre de confirmation, puis validation.
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Désactiver le compte de Mona Membre ?')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Désactiver' }))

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

  it('supprime un membre après avoir tapé son identifiant', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([admin, member]))
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null })
      .mockResolvedValueOnce(ok([admin]))
    vi.stubGlobal('fetch', fetchMock)

    render(<AccountsSection />)
    await screen.findByText('Mona Membre')
    // Pas de suppression pour l'administrateur (lui-même).
    expect(screen.getAllByRole('button', { name: /^Options : compte/ })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /^Options : compte/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Supprimer/ }))
    const dialog = await screen.findByRole('alertdialog')
    const confirm = within(dialog).getByRole('button', { name: 'Supprimer définitivement' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'mona.membre' } })
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)

    expect(await screen.findByText('Compte de Mona Membre supprimé avec toutes ses données.')).toBeTruthy()
    expect(fetchMock.mock.calls[1]).toEqual(['/api/admin/accounts/m1', { method: 'DELETE' }])
  })

  it('nomme un membre administrateur après confirmation', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([admin, member]))
      .mockResolvedValueOnce(ok({ ...member, is_admin: true }))
      .mockResolvedValueOnce(ok([admin, { ...member, is_admin: true }]))
    vi.stubGlobal('fetch', fetchMock)

    render(<AccountsSection />)
    await screen.findByText('Mona Membre')
    fireEvent.click(screen.getByRole('button', { name: /^Options : compte/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Nommer admin/ }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Nommer' }))

    expect(await screen.findByText('Mona Membre est maintenant administrateur.')).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/admin/accounts/m1/admin')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ is_admin: true })
    await screen.findByText('Mona Membre')
    fireEvent.click(screen.getByRole('button', { name: /^Options : compte/ }))
    expect(await screen.findByRole('menuitem', { name: /^Retirer admin/ })).toBeTruthy()
  })

  it('modifie l’identité d’un membre', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(ok([admin, member]))
      .mockResolvedValueOnce(ok({ ...member, first_name: 'Monique' }))
      .mockResolvedValueOnce(ok([admin, { ...member, first_name: 'Monique' }]))
    vi.stubGlobal('fetch', fetchMock)

    render(<AccountsSection />)
    await screen.findByText('Mona Membre')
    fireEvent.click(screen.getByRole('button', { name: /^Options : compte/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /^Modifier/ }))
    const form = screen.getByRole('form', { name: 'Modifier le compte de Mona Membre' })
    fireEvent.change(within(form).getByLabelText('Prénom'), { target: { value: 'Monique' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Compte de Monique Membre modifié.')).toBeTruthy()
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      first_name: 'Monique', last_name: 'Membre', email: 'mona@example.test', username: 'mona.membre',
    })
  })
})
