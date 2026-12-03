import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const toast = vi.fn()

vi.mock('../../components/ui/ToastProvider', () => ({
  useToast: () => ({ toast }),
}))

vi.mock('./backupApi', async importOriginal => ({
  ...await importOriginal<typeof import('./backupApi')>(),
  fetchBackups: vi.fn(),
  fetchBackupStatus: vi.fn(),
  createBackup: vi.fn(),
  deleteBackup: vi.fn(),
  restoreBackupFile: vi.fn(),
  restoreExistingBackup: vi.fn(),
}))

import * as api from './backupApi'
import {
  BackupSection,
} from './BackupSection'


const ARCHIVE = {
  filename: 'opencoach-backup-20261203.zip',
  createdAt: '2026-12-03T03:30:00',
  sizeBytes: 2048,
}


describe('BackupSection', () => {
  beforeEach(() => {
    toast.mockReset()
    vi.mocked(api.fetchBackups).mockResolvedValue([ARCHIVE])
    vi.mocked(api.fetchBackupStatus).mockResolvedValue({
      status: 'success',
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('affiche les archives chargées', async () => {
    render(<BackupSection />)

    expect(
      await screen.findByRole('button', { name: 'Restaurer' }),
    ).toBeTruthy()
    expect(screen.queryByText('Aucune sauvegarde disponible.')).toBeNull()
  })

  it('affiche un état vide et l’erreur de chargement', async () => {
    vi.mocked(api.fetchBackups).mockRejectedValue(
      new Error('Serveur indisponible'),
    )

    render(<BackupSection />)

    expect(
      await screen.findByText('Serveur indisponible'),
    ).toBeTruthy()
    expect(screen.getByText('Aucune sauvegarde disponible.')).toBeTruthy()
  })

  it('signale l’échec de la sauvegarde automatique', async () => {
    vi.mocked(api.fetchBackupStatus).mockResolvedValue({
      status: 'failed',
      error: 'Disque plein',
    })

    render(<BackupSection />)

    expect(await screen.findByText('Disque plein')).toBeTruthy()
  })

  it('crée une sauvegarde puis recharge la liste', async () => {
    vi.mocked(api.createBackup).mockResolvedValue(undefined as never)

    render(<BackupSection />)
    await screen.findByRole('button', { name: 'Restaurer' })

    fireEvent.click(screen.getByRole('button', { name: /Sauvegarder/ }))

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          title: 'Sauvegarde créée',
        }),
      ),
    )
    expect(api.createBackup).toHaveBeenCalledTimes(1)
    expect(api.fetchBackups).toHaveBeenCalledTimes(2)
  })

  it('ne supprime rien si la confirmation est refusée', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<BackupSection />)
    await screen.findByRole('button', { name: 'Restaurer' })

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))

    expect(api.deleteBackup).not.toHaveBeenCalled()
  })

  it('restaure une archive existante après confirmation', async () => {
    vi.mocked(api.restoreExistingBackup).mockResolvedValue({
      restored: true,
      safetyBackupFilename: 'securite.zip',
      importedRevision: 'head',
      environmentRestored: false,
      planningStatus: 'skipped',
      planningSessionCount: 0,
    })

    render(<BackupSection />)
    await screen.findByRole('button', { name: 'Restaurer' })

    fireEvent.click(screen.getByRole('button', { name: 'Restaurer' }))

    const confirm = await screen.findByRole('button', {
      name: /Restaurer les données/,
    })
    fireEvent.click(confirm)

    await waitFor(() =>
      expect(api.restoreExistingBackup).toHaveBeenCalledWith(
        ARCHIVE.filename,
      ),
    )
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          title: 'Restauration terminée',
        }),
      ),
    )
  })

  it('désactive la restauration par import tant qu’aucun fichier n’est choisi', async () => {
    render(<BackupSection />)
    await screen.findByRole('button', { name: 'Restaurer' })

    fireEvent.click(screen.getByRole('button', { name: /Importer/ }))

    const confirm = await screen.findByRole('button', {
      name: /Restaurer les données/,
    }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)

    const input = document.getElementById(
      'backup-import-file',
    ) as HTMLInputElement
    fireEvent.change(input, {
      target: {
        files: [new File(['zip'], 'archive.zip', { type: 'application/zip' })],
      },
    })

    expect(confirm.disabled).toBe(false)
  })
})
