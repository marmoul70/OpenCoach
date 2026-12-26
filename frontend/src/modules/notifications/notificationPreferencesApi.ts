/** Types de notifications activés ou coupés par l'athlète (tout le compte). */

export interface NotificationKindPreference {
  key: string
  label: string
  description: string
  enabled: boolean
  /** Concerne l'instance : proposé aux seuls administrateurs. */
  admin_only?: boolean
}

async function call(options: RequestInit = {}): Promise<NotificationKindPreference[]> {
  const response = await fetch('/api/notifications/preferences', {
    ...options,
    credentials: 'include',
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
  })
  if (!response.ok) throw new Error('Impossible de lire les préférences de notifications.')
  const data = await response.json() as { kinds: NotificationKindPreference[] }
  return data.kinds
}

export function fetchNotificationKinds(): Promise<NotificationKindPreference[]> {
  return call()
}

export function saveNotificationKind(key: string, enabled: boolean): Promise<NotificationKindPreference[]> {
  return call({ method: 'PUT', body: JSON.stringify({ [key]: enabled }) })
}

/** Vrai si ce type est activé (activé par défaut si la lecture échoue). */
export async function isNotificationKindEnabled(key: string): Promise<boolean> {
  try {
    const kinds = await fetchNotificationKinds()
    return kinds.find(kind => kind.key === key)?.enabled !== false
  } catch {
    return true
  }
}

/** E-mail en secours : envoyé quand aucun appareil ne reçoit les notifications. */
export interface EmailFallback {
  enabled: boolean
  /** Un serveur d'e-mails est réglé sur l'instance. */
  mailReady: boolean
}

async function readFallback(response: Response): Promise<EmailFallback> {
  if (!response.ok) throw new Error('Impossible de lire le réglage des e-mails.')
  const data = await response.json() as { email_fallback?: boolean; mail_ready?: boolean }
  return { enabled: data.email_fallback !== false, mailReady: data.mail_ready === true }
}

export async function fetchEmailFallback(): Promise<EmailFallback> {
  return readFallback(await fetch('/api/notifications/preferences', { credentials: 'include', headers: { Accept: 'application/json' } }))
}

export async function saveEmailFallback(enabled: boolean): Promise<EmailFallback> {
  return readFallback(await fetch('/api/notifications/preferences', {
    method: 'PUT',
    credentials: 'include',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email_fallback: enabled }),
  }))
}
