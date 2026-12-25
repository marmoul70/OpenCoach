/** Surveillance externe : pulsations vers un service tiers (réservé à l'administrateur). */

export type PulseKind = 'heartbeat' | 'backup'

export interface PulseState {
  /** Adresse masquée (« https://hôte/…9f3a »), jamais l'adresse complète. */
  url: string | null
  last_at: string | null
  error: string | null
}

export interface MonitoringState {
  heartbeat: PulseState
  backup: PulseState
}


async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    let detail = 'Action impossible : vérifie l’adresse collée.'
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


export function fetchMonitoring(): Promise<MonitoringState> {
  return send('/api/admin/monitoring', 'GET')
}

/** `undefined` : adresse inchangée ; chaîne vide : adresse retirée. */
export function saveMonitoring(input: { heartbeat_url?: string, backup_url?: string }): Promise<MonitoringState> {
  return send('/api/admin/monitoring', 'PUT', input)
}

export function testPulse(kind: PulseKind): Promise<{ ok: boolean, error: string | null }> {
  return send(`/api/admin/monitoring/test/${kind}`, 'POST')
}
