/** Serveur d'e-mails de l'instance (réservé à l'administrateur). */

export type MailSecurity = 'starttls' | 'ssl' | 'none'

export interface MailSettings {
  source: 'database' | 'environment' | null
  host: string
  port: number
  security: MailSecurity
  username: string
  password_set: boolean
  from_email: string
  from_name: string
  admin_email: string
}

export interface MailSettingsInput {
  host: string
  port: number
  security: MailSecurity
  username: string
  /** Vide : mot de passe inchangé. */
  password: string
  from_email: string
  from_name: string
}


async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    let detail = 'Action impossible : vérifie les champs saisis.'
    try {
      const data = await response.json()
      if (typeof data?.detail === 'string') detail = data.detail
    } catch {
      // Réponse sans JSON : message générique.
    }
    throw new Error(detail)
  }
  return response.json() as Promise<T>
}


export function fetchMailSettings(): Promise<MailSettings> {
  return send('/api/admin/mail', 'GET')
}


export function saveMailSettings(settings: MailSettingsInput): Promise<MailSettings> {
  return send('/api/admin/mail', 'PUT', settings)
}


export function sendTestMail(recipient: string): Promise<{ message: string }> {
  return send('/api/admin/mail/test', 'POST', { recipient })
}
