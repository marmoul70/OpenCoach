import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const saveExportSettings = vi.fn()
const testExportSettings = vi.fn()
vi.mock('./exportApi', async importOriginal => ({
  ...(await importOriginal<typeof import('./exportApi')>()),
  saveExportSettings: (draft: unknown) => saveExportSettings(draft),
  testExportSettings: (draft: unknown) => testExportSettings(draft),
}))

import { ExportPanel } from './ExportPanel'
import type { BackupExportState } from './exportApi'

const saved: BackupExportState = {
  configured: true, source: 'settings', directory: '\\\\192.168.1.20\\Backups\\OpenCoach', retention_days: 30, last: null,
  settings: {
    mode: 'smb', enabled: true, smb_host: '192.168.1.20', smb_share: 'Backups', smb_path: 'OpenCoach',
    smb_username: 'athlete', has_password: true, folder_path: null, retention_days: 30,
  },
}

function type(label: string | RegExp, value: string) {
  const field = screen.getByLabelText(label)
  fireEvent.pointerDown(field)
  fireEvent.change(field, { target: { value } })
}

describe('ExportPanel', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('teste puis enregistre le partage du NAS', async () => {
    testExportSettings.mockResolvedValue({ destination: '\\\\192.168.1.20\\Backups\\OpenCoach' })
    saveExportSettings.mockResolvedValue(saved)
    const onSaved = vi.fn()
    const onClose = vi.fn()
    render(<ExportPanel state={null} onClose={onClose} onSaved={onSaved} />)

    expect(screen.getByRole('region', { name: 'À préparer sur le NAS' }).textContent).toContain('SMB')
    type(/^Adresse du NAS/, '192.168.1.20')
    type(/^Dossier partagé/, 'Backups')
    type(/^Utilisateur du NAS/, 'athlete')
    type('Mot de passe', 'secret')
    fireEvent.click(screen.getByRole('button', { name: 'Tester' }))
    expect((await screen.findByRole('status')).textContent).toContain('OpenCoach peut écrire dans')
    expect(testExportSettings.mock.calls[0][0]).toMatchObject({
      mode: 'smb', smb_host: '192.168.1.20', smb_share: 'Backups', smb_path: 'OpenCoach', smb_username: 'athlete', password: 'secret', enabled: true,
    })

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
    expect(onClose).toHaveBeenCalled()
  })

  it('garde le mot de passe enregistré et dit l’erreur du NAS', async () => {
    testExportSettings.mockRejectedValue(new Error('Le NAS refuse l’identifiant ou le mot de passe.'))
    render(<ExportPanel state={saved} onClose={vi.fn()} onSaved={vi.fn()} />)
    expect(screen.getByLabelText('Mot de passe').getAttribute('placeholder')).toBe('Enregistré : laisse vide')
    fireEvent.click(screen.getByRole('button', { name: 'Tester' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Le NAS refuse l’identifiant ou le mot de passe.')
    expect(testExportSettings.mock.calls[0][0]).toMatchObject({ password: '' })
    // Autre utilisateur : le mot de passe enregistré ne vaut plus.
    type(/^Utilisateur du NAS/, 'autre')
    expect(screen.getByLabelText('Mot de passe').getAttribute('placeholder')).toBe('')
  })

  it('règle un dossier de la VM', async () => {
    saveExportSettings.mockResolvedValue(saved)
    render(<ExportPanel state={null} onClose={vi.fn()} onSaved={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: /Dossier de la VM/ }))
    expect(screen.queryByLabelText(/^Adresse du NAS/)).toBeNull()
    type(/Dossier sur la VM/, '/mnt/nas/opencoach')
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(saveExportSettings).toHaveBeenCalled())
    expect(saveExportSettings.mock.calls[0][0]).toMatchObject({ mode: 'folder', folder_path: '/mnt/nas/opencoach' })
  })
})
