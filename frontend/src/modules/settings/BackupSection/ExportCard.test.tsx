import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fetchBackupExport = vi.fn()
const runBackupExport = vi.fn()
vi.mock('./exportApi', () => ({
  fetchBackupExport: () => fetchBackupExport(),
  runBackupExport: () => runBackupExport(),
}))

import { ExportCard } from './ExportCard'

describe('ExportCard', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('propose de régler le NAS quand rien n’est réglé', async () => {
    fetchBackupExport.mockResolvedValue({ configured: false, source: null, directory: null, retention_days: null, settings: null, last: null })
    render(<ExportCard />)
    expect(await screen.findByRole('button', { name: 'Régler le NAS' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Copier la dernière/ })).toBeNull()
  })

  it('copie la dernière sauvegarde à la demande', async () => {
    fetchBackupExport.mockResolvedValue({ configured: true, source: 'env', directory: '/mnt/nas/opencoach', retention_days: 30, settings: null, last: null })
    runBackupExport.mockResolvedValue({ filename: 'opencoach-2026-12-09_033000.zip', directory: '/mnt/nas/opencoach' })
    render(<ExportCard />)
    fireEvent.click(await screen.findByRole('button', { name: /Copier la dernière sauvegarde/ }))
    expect(await screen.findByText('opencoach-2026-12-09_033000.zip copiée dans /mnt/nas/opencoach.')).toBeTruthy()
  })

  it('dit si les copies sont chiffrées', async () => {
    const settings = { mode: 'folder', enabled: true, smb_host: null, smb_share: null, smb_path: null, smb_username: null, has_password: false, folder_path: '/mnt/nas', retention_days: 30 }
    fetchBackupExport.mockResolvedValue({ configured: true, source: 'settings', directory: '/mnt/nas', retention_days: 30, settings: { ...settings, encrypted: false }, last: null })
    render(<ExportCard />)
    expect(await screen.findByText(/Copies en clair/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Chiffrer les copies' })).toBeTruthy()
    cleanup()
    fetchBackupExport.mockResolvedValue({ configured: true, source: 'settings', directory: '/mnt/nas', retention_days: 30, settings: { ...settings, encrypted: true }, last: null })
    render(<ExportCard />)
    expect(await screen.findByText(/Copies chiffrées par ta phrase secrète/)).toBeTruthy()
  })
})
