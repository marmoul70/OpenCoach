/** Envoi d'un parcours dans « Parcours » de l'application COROS. */

async function send(url: string): Promise<void> {
  const response = await fetch(url, { method: 'POST' })
  if (response.ok) return
  let message = 'Envoi à COROS impossible.'
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    // Réponse sans message : texte par défaut.
  }
  throw new Error(message)
}

export function sendPlannedRouteToCoros(routeId: string): Promise<void> {
  return send(`/api/routes/${encodeURIComponent(routeId)}/coros`)
}

export function sendRaceCourseToCoros(raceId: string): Promise<void> {
  return send(`/api/races/${encodeURIComponent(raceId)}/course/coros`)
}
