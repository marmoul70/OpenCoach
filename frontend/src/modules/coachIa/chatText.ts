/** Textes de la discussion : suggestions selon la page, ligne du quota. */

import type { Limits, PageContext } from './coachIaApi'


export function suggestions(kind: PageContext['kind']): string[] {
  const first = {
    session: 'Explique-moi cette séance et comment la réussir.',
    race: 'Où en est ma préparation pour cette course ?',
    activity: 'Que penses-tu de cette sortie ?',
    page: 'Pourquoi ma séance d’aujourd’hui ?',
  }[kind]
  return [
    first,
    'Comment se passe ma semaine ?',
    'Je suis à plat aujourd’hui, je fais quoi ?',
    'Comment bien récupérer après une grosse sortie ?',
  ]
}

export function limitsLabel(limits: Limits | null): string | null {
  if (!limits || typeof limits.five_hour !== 'number') return null
  // Fraction (0,79) ou déjà en pourcentage (79) selon la version de Claude Code.
  const percent = Math.round(limits.five_hour <= 1 ? limits.five_hour * 100 : limits.five_hour)
  return `Abonnement Claude : ${percent} % de la fenêtre de 5 h utilisés.`
}

/**
 * Pendant que la réponse arrive, les codes d'action ([[action:D1-1]], [[rappel:…]]) ne
 * s'affichent pas, même à moitié reçus : le serveur les remplace à la fin par des cartes.
 */
export function hideActionCodes(text: string): string {
  return text
    .replace(/\[\[\s*(?:action|rappel|retenir|titre)\s*:[^\]]*\]\]/g, '')
    .replace(/\[\[[^\]]*$|\[$/, '')
    .replace(/\n{3,}/g, '\n\n')
}
