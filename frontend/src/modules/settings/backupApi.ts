import { passphraseHeaders } from '../../core/backup/encryptedBackup'

export interface BackupInfo {
  filename: string
  createdAt: string
  sizeBytes: number
}


interface ApiBackupInfo {
  filename: string
  created_at: string
  size_bytes: number
}


export type BackupStatusValue =
  | 'success'
  | 'failed'
  | 'unknown'


export interface BackupStatus {
  status: BackupStatusValue
  executedAt?: string
  filename?: string
  error?: string
}


interface ApiBackupStatus {
  status: BackupStatusValue
  executed_at: string | null
  filename: string | null
  error: string | null
}


export interface BackupRestoreResult {
  restored: boolean
  safetyBackupFilename: string
  importedRevision: string
  environmentRestored: boolean
  planningStatus: 'generated' | 'already_present' | 'skipped' | 'failed'
  planningSessionCount: number
  planningMessage?: string
}


interface ApiBackupRestoreResult {
  restored: boolean
  safety_backup_filename: string
  imported_revision: string
  environment_restored?: boolean
  planning_status?: 'generated' | 'already_present' | 'skipped' | 'failed'
  planning_session_count?: number
  planning_message?: string | null
}


function fromApi(
  backup: ApiBackupInfo,
): BackupInfo {
  return {
    filename: backup.filename,
    createdAt: backup.created_at,
    sizeBytes: backup.size_bytes,
  }
}


function restoreFromApi(
  result: ApiBackupRestoreResult,
): BackupRestoreResult {
  return {
    restored: result.restored,
    safetyBackupFilename:
      result.safety_backup_filename,
    importedRevision: result.imported_revision,
    environmentRestored: result.environment_restored ?? false,
    planningStatus: result.planning_status ?? 'skipped',
    planningSessionCount: result.planning_session_count ?? 0,
    planningMessage: result.planning_message ?? undefined,
  }
}


async function errorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data =
      await response.json() as {
        detail?: string
      }

    return (
      data.detail
      ?? fallback
    )

  } catch {
    return fallback
  }
}


export async function fetchBackups(): Promise<
  BackupInfo[]
> {
  const response = await fetch(
    '/api/backups',
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        'Impossible de charger les sauvegardes.',
      ),
    )
  }

  const data =
    await response.json() as ApiBackupInfo[]

  return data.map(
    fromApi,
  )
}


export async function createBackup(): Promise<
  BackupInfo
> {
  const response = await fetch(
    '/api/backups',
    {
      method: 'POST',
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        'Impossible de créer la sauvegarde.',
      ),
    )
  }

  const data =
    await response.json() as ApiBackupInfo

  return fromApi(
    data,
  )
}


export async function fetchBackupStatus(): Promise<
  BackupStatus
> {
  const response = await fetch(
    '/api/backups/status',
  )

  if (!response.ok) {
    throw new Error(
      'Impossible de contrôler la sauvegarde automatique.',
    )
  }

  const data =
    await response.json() as ApiBackupStatus

  return {
    status: data.status,
    executedAt:
      data.executed_at
      ?? undefined,
    filename:
      data.filename
      ?? undefined,
    error:
      data.error
      ?? undefined,
  }
}


export async function deleteBackup(
  filename: string,
): Promise<void> {
  const response = await fetch(
    (
      '/api/backups/'
      + encodeURIComponent(
        filename,
      )
    ),
    {
      method: 'DELETE',
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        'Impossible de supprimer la sauvegarde.',
      ),
    )
  }
}


export async function restoreExistingBackup(
  filename: string,
): Promise<BackupRestoreResult> {
  const response = await fetch(
    (
      '/api/backups/'
      + encodeURIComponent(
        filename,
      )
      + '/restore'
    ),
    {
      method: 'POST',
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        'Impossible de restaurer la sauvegarde.',
      ),
    )
  }

  const data =
    await response.json() as ApiBackupRestoreResult

  const result = restoreFromApi(data)
  await waitForBackendRestart(result.environmentRestored)
  return result
}


export async function restoreBackupFile(
  file: File,
  passphrase?: string,
): Promise<BackupRestoreResult> {
  const response = await fetch(
    '/api/backups/restore',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/zip',
        ...passphraseHeaders(passphrase),
      },
      body: file,
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(
        response,
        'Impossible de restaurer la sauvegarde.',
      ),
    )
  }

  const data =
    await response.json() as ApiBackupRestoreResult

  const result = restoreFromApi(data)
  await waitForBackendRestart(result.environmentRestored)
  return result
}



async function waitForBackendRestart(environmentRestored: boolean): Promise<void> {
  if (!environmentRestored) return
  await new Promise(resolve => window.setTimeout(resolve, 1800))
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    try {
      const response = await fetch('/api/health/ready', { cache: 'no-store' })
      if (response.ok) return
    } catch {
      // Backend restart in progress.
    }
    await new Promise(resolve => window.setTimeout(resolve, 1000))
  }
  throw new Error('La sauvegarde est restaurée, mais le backend ne répond pas encore.')
}
export function backupDownloadUrl(
  filename: string,
): string {
  return (
    '/api/backups/'
    + encodeURIComponent(
      filename,
    )
    + '/download'
  )
}
