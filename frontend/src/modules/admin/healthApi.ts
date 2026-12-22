/** Santé du serveur : état d'ensemble lu par le serveur, sans rien modifier. */

export type HealthStatus = 'ok' | 'warning' | 'error' | 'muted'

export interface HealthCheck {
  id: string
  label: string
  status: HealthStatus
  detail: string
  /** machine, data ou services. */
  group: string
}

export interface HealthGauge {
  id: string
  label: string
  percent: number
  detail: string
}

export interface ServerHealth {
  status: Exclude<HealthStatus, 'muted'>
  headline: string
  checked_at: string
  version: string | null
  server_uptime: string
  machine_uptime: string | null
  gauges: HealthGauge[]
  checks: HealthCheck[]
}

export async function fetchServerHealth(): Promise<ServerHealth> {
  const response = await fetch('/api/admin/health', { credentials: 'include' })
  if (!response.ok) throw new Error('État du serveur indisponible.')
  return response.json() as Promise<ServerHealth>
}
