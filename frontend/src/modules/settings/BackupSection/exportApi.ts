/** Copie des sauvegardes vers une destination externe (NAS). */

export type ExportMode = 'smb' | 'folder'

export interface ExportSettings {
  mode: ExportMode
  enabled: boolean
  smb_host: string | null
  smb_share: string | null
  /** Sous-dossier du partage, écrit avec des « / ». */
  smb_path: string | null
  smb_username: string | null
  /** Un mot de passe est enregistré (jamais renvoyé). */
  has_password: boolean
  folder_path: string | null
  retention_days: number
  /** Copies chiffrées par une phrase secrète (.zip.enc), jamais renvoyée. */
  encrypted?: boolean
}

export interface BackupExportState {
  configured: boolean
  /** « settings » : réglé dans l'administration ; « env » : ancienne variable du .env. */
  source: 'settings' | 'env' | null
  /** Destination lisible (\\nas\partage\dossier ou chemin de la VM). */
  directory: string | null
  retention_days: number | null
  settings: ExportSettings | null
  last: { status: 'success' | 'failed'; executed_at: string; directory: string | null; filename: string | null; error: string | null } | null
}

export interface ExportDraft {
  mode: ExportMode
  enabled: boolean
  smb_host: string
  smb_share: string
  smb_path: string
  smb_username: string
  /** Vide : le mot de passe enregistré est gardé (même NAS, même identifiant). */
  password: string
  folder_path: string
  retention_days: number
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

const json = (method: 'POST' | 'PUT', body: unknown): RequestInit => ({
  method,
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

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

export async function saveExportSettings(draft: ExportDraft): Promise<BackupExportState> {
  const response = await fetch('/api/backups/export/settings', json('PUT', draft))
  if (!response.ok) throw new Error(await detail(response, 'Réglage non enregistré.'))
  return response.json() as Promise<BackupExportState>
}

/** Chiffre les prochaines copies avec cette phrase (12 caractères au moins). */
export async function saveExportEncryption(passphrase: string): Promise<BackupExportState> {
  const response = await fetch('/api/backups/export/encryption', json('PUT', { passphrase }))
  if (!response.ok) throw new Error(await detail(response, 'Phrase secrète non enregistrée.'))
  return response.json() as Promise<BackupExportState>
}

/** Les prochaines copies partent en clair. */
export async function removeExportEncryption(): Promise<BackupExportState> {
  const response = await fetch('/api/backups/export/encryption', { method: 'DELETE', credentials: 'include' })
  if (!response.ok) throw new Error(await detail(response, 'Réglage non enregistré.'))
  return response.json() as Promise<BackupExportState>
}

/** Écrit puis efface un petit fichier sur la destination, sans rien enregistrer. */
export async function testExportSettings(draft: ExportDraft): Promise<{ destination: string }> {
  const response = await fetch('/api/backups/export/test', json('POST', draft))
  if (!response.ok) throw new Error(await detail(response, 'Le test a échoué.'))
  return response.json() as Promise<{ destination: string }>
}

export function draftFrom(state: BackupExportState | null): ExportDraft {
  const settings = state?.settings
  return {
    mode: settings?.mode ?? (state?.source === 'env' ? 'folder' : 'smb'),
    enabled: settings?.enabled ?? true,
    smb_host: settings?.smb_host ?? '',
    smb_share: settings?.smb_share ?? '',
    smb_path: settings?.smb_path ?? 'OpenCoach',
    smb_username: settings?.smb_username ?? '',
    password: '',
    folder_path: settings?.folder_path ?? (state?.source === 'env' ? state.directory ?? '' : ''),
    retention_days: settings?.retention_days ?? state?.retention_days ?? 30,
  }
}
