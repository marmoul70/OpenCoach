/** Envoi d'une séance à Intervals.icu, pour une montre autre que COROS. */

import type { TrainingSession } from './types'

export interface IntervalsMenuAction {
  label: string
  status: string
  /** Séance sans étapes : entrée grisée qui explique pourquoi. */
  unavailable?: boolean
}

/** Ce que le menu affiche (null : séance non concernée). */
export function intervalsAction(session: TrainingSession): IntervalsMenuAction | null {
  if (session.status !== 'planned' || session.type === 'rest') return null
  if (!session.prescription) {
    return { label: 'Envoyer vers Intervals.icu', status: 'Séance ajoutée à la main : pas d’étapes à envoyer', unavailable: true }
  }
  if (session.intervalsSyncStatus === 'synced') return { label: 'Mettre à jour dans Intervals.icu', status: 'Déjà dans Intervals.icu' }
  if (session.intervalsSyncStatus === 'failed') return { label: 'Réessayer l’envoi Intervals.icu', status: 'Dernier envoi échoué' }
  return { label: 'Envoyer vers Intervals.icu', status: 'Sinon elle part la veille à 20 h' }
}

export async function sendSessionToIntervals(sessionId: string): Promise<string> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}/intervals`, { method: 'POST' })
  const payload = await response.json().catch(() => null) as { message?: string; detail?: string } | null
  if (!response.ok) throw new Error(payload?.detail ?? 'Envoi à Intervals.icu impossible.')
  return payload?.message ?? 'Séance envoyée à Intervals.icu.'
}
