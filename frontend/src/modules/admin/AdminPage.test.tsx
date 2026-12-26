import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../settings/AccountsSection', () => ({ AccountsSection: () => <p>Section comptes</p> }))
vi.mock('../settings/TasksSection', () => ({ TasksSection: () => <p>Section tâches</p> }))
vi.mock('../settings/BackupSection', () => ({ BackupSection: () => <p>Section sauvegardes</p> }))
vi.mock('./JournalSection', () => ({ JournalSection: () => <p>Section journal</p> }))
vi.mock('./MailSection', () => ({ MailSection: () => <p>Section e-mail</p> }))
vi.mock('./OverviewSection', () => ({ OverviewSection: () => <p>Section vue d’ensemble</p> }))

import { AdminPage } from './AdminPage'


function stubAccount(isAdmin: boolean) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
    ok: true,
    json: async () => ({ username: 'eva', email: 'eva@example.test', active: true, is_admin: isAdmin }),
  })))
}


describe('AdminPage', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    cleanup()
    vi.unstubAllGlobals()
  })

  it('ouvre la vue d’ensemble puis chaque rubrique pour l’administrateur', async () => {
    stubAccount(true)
    render(<AdminPage />)
    expect(await screen.findByText('Section vue d’ensemble')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Comptes/ }))
    expect(screen.getByText('Section comptes')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /E-mail/ }))
    expect(screen.getByText('Section e-mail')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Tâches/ }))
    expect(screen.getByText('Section tâches')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Journal/ }))
    expect(screen.getByText('Section journal')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Sauvegardes/ }))
    expect(screen.getByText('Section sauvegardes')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Sauvegardes/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('refuse les autres comptes', async () => {
    stubAccount(false)
    render(<AdminPage />)
    expect(await screen.findByText('Réservé à l’administrateur')).toBeTruthy()
    expect(screen.queryByText('Section comptes')).toBeNull()
  })
})
