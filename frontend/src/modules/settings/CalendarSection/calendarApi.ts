async function request(method: string): Promise<string | null> {
  const response = await fetch('/api/calendar/races-feed', { method })
  if (!response.ok) {
    let message = 'Agenda indisponible pour le moment.'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
  if (response.status === 204) return null
  const body = await response.json()
  return typeof body?.path === 'string' ? body.path : null
}

export const fetchFeedPath = () => request('GET')
export const createFeed = () => request('POST')
export const deleteFeed = () => request('DELETE')

/** Adresse complète du flux, sur le domaine de l'application. */
export function feedUrl(path: string, origin = window.location.origin): string {
  return `${origin}${path}`
}

/** Lien « webcal » : ouvre directement l'abonnement sur iPhone et Mac. */
export function webcalUrl(url: string): string {
  return url.replace(/^https?:/, 'webcal:')
}

/** Abonnement Google Agenda (depuis un navigateur). */
export function googleCalendarUrl(url: string): string {
  return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl(url))}`
}
