/** Lien public d'un parcours : la page montre la carte et donne le GPX. */

async function failure(response: Response, fallback: string): Promise<Error> {
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') return new Error(body.detail)
  } catch {
    // Réponse sans détail lisible.
  }
  return new Error(fallback)
}

/** Envoie la carte dessinée ; rend l'adresse complète du lien (toujours la même pour un parcours). */
export async function publishRouteCard(routeId: string, image: Blob): Promise<string> {
  const response = await fetch(`/api/routes/${encodeURIComponent(routeId)}/share`, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/png' },
    body: image,
  })
  if (!response.ok) throw await failure(response, 'Le lien du parcours n’a pas pu être créé.')
  const { path } = await response.json() as { path: string }
  return `${window.location.origin}${path}`
}

export async function removeRouteShare(routeId: string): Promise<void> {
  const response = await fetch(`/api/routes/${encodeURIComponent(routeId)}/share`, { method: 'DELETE' })
  if (!response.ok) throw await failure(response, 'Le lien n’a pas pu être retiré.')
}
