/** Copie des sauvegardes vers un dossier externe (NAS). */

export interface BackupExportState {
  configured: boolean
  directory: string | null
  retention_days: number
  last: { status: 'success' | 'failed'; executed_at: string; directory: string | null; filename: string | null; error: string | null } | null
}

async function detail(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') return body.detail
  } catch {
    // corps illisible : message par défaut
  }
  return fallback
}

export async function fetchBackupExport(): Promise<BackupExportState> {
  const response = await fetch('/api/backups/export', { credentials: 'include' })
  if (!response.ok) throw new Error(await detail(response, 'État de l’export indisponible.'))
  return response.json() as Promise<BackupExportState>
}

export async function runBackupExport(): Promise<{ filename: string; directory: string }> {
  const response = await fetch('/api/backups/export', { method: 'POST', credentials: 'include' })
  if (!response.ok) throw new Error(await detail(response, 'Copie impossible.'))
  return response.json() as Promise<{ filename: string; directory: string }>
}
