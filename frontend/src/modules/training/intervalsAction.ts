/** Envoi d'une séance à Intervals.icu, pour une montre autre que COROS. */

import type { TrainingSession } from './types'

export interface IntervalsMenuAction {
  label: string
  status: string
  /** Séance sans étapes : entrée grisée qui explique pourquoi. */
  unavailable?: boolean
}

// Seuls la course (trail compris) et le vélo partent vers Intervals.icu
// (`_map_sport_type` du serveur) : un renforcement y serait refusé.
const SENDABLE_SPORTS = /^(run|running|trail ?run|trail_run|trail running|ride|cycling|bike)$/i

/** Ce que le menu affiche (null : séance non concernée). */
export function intervalsAction(session: TrainingSession): IntervalsMenuAction | null {
  if (session.status !== 'planned' || session.type === 'rest') return null
  if (!SENDABLE_SPORTS.test((session.sportType ?? '').trim())) {
    return { label: 'Envoyer sur ta montre', status: 'Intervals.icu ne reçoit que la course et le vélo : suis-la dans OpenCoach', unavailable: true }
  }
  if (!session.prescription) {
    return { label: 'Envoyer sur ta montre', status: 'Séance ajoutée à la main : pas d’étapes à envoyer', unavailable: true }
  }
  if (session.intervalsSyncStatus === 'synced') return { label: 'Mettre à jour sur ta montre', status: 'Déjà envoyée' }
  if (session.intervalsSyncStatus === 'failed') return { label: 'Réessayer l’envoi', status: 'Dernier envoi échoué' }
  return { label: 'Envoyer sur ta montre', status: 'Sinon elle part la veille à 20 h' }
}

export async function sendSessionToIntervals(sessionId: string): Promise<string> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}/intervals`, { method: 'POST' })
  const payload = await response.json().catch(() => null) as { message?: string; detail?: string } | null
  if (!response.ok) throw new Error(payload?.detail ?? 'Envoi impossible.')
  return payload?.message ?? 'Séance envoyée sur ta montre.'
}
