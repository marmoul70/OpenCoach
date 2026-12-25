/**
 * Limites de débit du serveur (429) : un seul endroit les signale à l'athlète.
 *
 * Chaque écran gère ses erreurs à sa façon et n'affiche pas toujours le message
 * du serveur. On écoute donc les réponses 429 de l'API et on émet un événement
 * que `ToastProvider` affiche (« Trop de synchros demandées : réessaie dans 8 min. »).
 */

export const RATE_LIMITED_EVENT = 'opencoach:rate-limited'

export interface RateLimitedDetail {
  message: string
}

const FALLBACK = 'Trop de demandes en peu de temps : réessaie dans quelques minutes.'

function isApiRequest(input: RequestInfo | URL): boolean {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  try {
    const url = new URL(raw, window.location.href)
    return url.origin === window.location.origin && url.pathname.startsWith('/api/')
  } catch {
    return false
  }
}

export async function rateLimitMessage(response: Response): Promise<string> {
  try {
    const payload = await response.clone().json() as { detail?: unknown }
    return typeof payload.detail === 'string' && payload.detail ? payload.detail : FALLBACK
  } catch {
    return FALLBACK
  }
}

let installed = false

export function installRateLimitNotice(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  const original = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input, init)
    if (response.status === 429 && isApiRequest(input)) {
      const message = await rateLimitMessage(response)
      window.dispatchEvent(new CustomEvent<RateLimitedDetail>(RATE_LIMITED_EVENT, { detail: { message } }))
    }
    return response
  }
}
