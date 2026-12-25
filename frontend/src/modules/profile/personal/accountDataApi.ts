/** Mes données : télécharger l'archive complète, supprimer mon compte. */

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
  const response = await fetch('/api/account/export', { credentials: 'same-origin' })
  if (!response.ok) throw new Error(await detailOf(response, 'Export impossible pour le moment.'))
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = exportFileName(response.headers.get('content-disposition'))
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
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
