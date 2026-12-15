/** État de l'envoi d'une séance à la montre, tel que le menu l'affiche. */

import type { TrainingSession } from './types'


const SUPPORTED_SPORTS = ['run', 'running', 'trailrun', 'trailrunning', 'ride', 'cycling', 'bike']

export function isPendingInProgress(session: TrainingSession): boolean {
  return session.corosSyncStatus === 'pending'
    && Boolean(session.corosSyncStartedAt)
    && Date.now() - new Date(session.corosSyncStartedAt as string).getTime() < 5 * 60 * 1000
}

export interface CorosMenuAction {
  label: string
  status: string
  busy: boolean
  /** Séance sans étapes (ajoutée à la main) : entrée grisée qui explique pourquoi. */
  unavailable?: boolean
}

/** Ce que le menu affiche pour l'envoi à la montre (null : séance non concernée). */
export function corosAction(session: TrainingSession): CorosMenuAction | null {
  const sport = (session.sportType ?? '').trim().toLowerCase().replace(/[\s_-]/g, '')
  if (session.status !== 'planned' || session.type === 'rest' || !SUPPORTED_SPORTS.includes(sport)) {
    return null
  }
  if (!session.prescription) {
    return { label: 'Envoyer vers COROS', status: 'Séance ajoutée à la main : pas d’étapes à envoyer', busy: true, unavailable: true }
  }
  const pending = isPendingInProgress(session)
  const unsure = session.corosSyncStatus === 'unknown' || (session.corosSyncStatus === 'pending' && !pending)
  if (pending) return { label: 'Envoi COROS en cours…', status: 'Envoi à ta montre en cours', busy: true }
  if (unsure) return { label: 'Vérifier COROS puis réessayer', status: 'Envoi à vérifier dans COROS', busy: false }
  if (session.corosSyncStatus === 'synced') return { label: 'Mettre à jour dans COROS', status: 'Sur ta montre', busy: false }
  if (session.corosSyncStatus === 'failed') return { label: 'Réessayer l’envoi COROS', status: 'Envoi à ta montre échoué', busy: false }
  return { label: 'Envoyer vers COROS', status: 'Pas encore sur ta montre', busy: false }
}
