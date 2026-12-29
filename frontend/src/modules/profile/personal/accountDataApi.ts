/** Mes données : télécharger l'archive complète, supprimer mon compte. */

import { downloadJobFile, runJob } from '../../../core/jobs/jobs'

async function detailOf(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json() as { detail?: unknown }
    return typeof payload.detail === 'string' ? payload.detail : fallback
  } catch {
    return fallback
  }
}

export function exportFileName(disposition: string | null, today = new Date()): string {
  const match = /filename="?([^";]+)"?/.exec(disposition ?? '')
  if (match) return match[1]
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return `opencoach-mes-donnees-${day}.zip`
}

export async function downloadMyData(): Promise<void> {
  // Préparée en tâche de fond (une dizaine de secondes) : l'écran reste libre.
  const job = await runJob('/api/account/export', 'Préparation de ton archive…', 'Export impossible pour le moment.')
  await downloadJobFile(job, exportFileName(null))
}

export async function deleteMyAccount(pin: string): Promise<void> {
  const response = await fetch('/api/account/delete', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin, confirm: true }),
  })
  if (!response.ok) throw new Error(await detailOf(response, 'Suppression impossible pour le moment.'))
}
