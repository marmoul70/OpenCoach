/** Changer une séance prévue : l'inverser, l'annuler, ou la déplacer si indisponible. */

export interface ChangeSession {
  id: string
  title: string
  date: string
  duration_minutes: number
  major: boolean
  on_watch: boolean
}

export interface ChangeOption {
  kind: 'move' | 'exchange'
  date: string
  other: ChangeSession | null
  warnings: string[]
  recommended: boolean
}

export interface ChangeOptions {
  session: ChangeSession
  unavailable: boolean
  /** Malade ou douleur forte : mieux vaut annuler. */
  cancel_recommended: boolean
  options: ChangeOption[]
}

export interface ChangeResult {
  session: ChangeSession
  other: ChangeSession | null
  watch_updated: string[]
  watch_manual: string[]
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Action impossible pour le moment.')
  }
  return response.json() as Promise<T>
}

export async function fetchChangeOptions(sessionId: string): Promise<ChangeOptions> {
  return read(await fetch(`/api/training-sessions/${sessionId}/change-options`))
}

export async function changeSession(
  sessionId: string,
  change: { action: 'cancel' } | { action: 'move', target_date: string },
): Promise<ChangeResult> {
  return read(await fetch(`/api/training-sessions/${sessionId}/change`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(change),
  }))
}
