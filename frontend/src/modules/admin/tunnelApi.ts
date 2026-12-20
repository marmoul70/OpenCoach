/** Accès internet : tunnel Cloudflare piloté par OpenCoach. Le jeton n'est jamais renvoyé. */

export interface TunnelState {
  /** cloudflared présent sur la VM. */
  installed: boolean
  has_token: boolean
  tunnel_id: string | null
  /** État du service : active, inactive, failed, activating… */
  service: string
  connections: number
  connected: boolean
  /** Ancien service système (installé avec sudo) encore actif. */
  legacy_active: boolean
}

async function call(path: string, init?: RequestInit): Promise<TunnelState> {
  const response = await fetch(`/api/admin/tunnel${path}`, { credentials: 'include', ...init })
  if (!response.ok) {
    let message = 'Action impossible.'
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') message = body.detail
    } catch {
      // corps illisible : message par défaut
    }
    throw new Error(message)
  }
  return response.json() as Promise<TunnelState>
}

export const fetchTunnel = () => call('')

export const saveTunnelToken = (token: string) => call('/token', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ token }),
})

export const restartTunnel = () => call('/restart', { method: 'POST' })

export const stopTunnel = () => call('/stop', { method: 'POST' })
