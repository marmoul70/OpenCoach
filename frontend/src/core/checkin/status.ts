/** Statut du ressenti du jour, partagé par Forme et la page Ressenti. */

import type { DailyCheckInState } from './api'

export type CheckInTone = 'muted' | 'warning' | 'success'

export function checkInStatus(
  state: DailyCheckInState | null,
): { label: string, tone: CheckInTone } {
  if (!state) {
    return { label: 'Pas encore renseigné', tone: 'muted' }
  }

  if (state.adaptation?.awaiting_athlete_decision) {
    return { label: 'Décision à prendre', tone: 'warning' }
  }

  const { checkin } = state
  if (checkin.illness || checkin.unavailable || checkin.energy_rating <= 2 || checkin.pain_wellness_rating <= 2) {
    return { label: 'À surveiller', tone: 'warning' }
  }

  if (state.adaptation?.decision === 'accepted') {
    return { label: 'Séance adaptée', tone: 'success' }
  }

  return { label: 'Bon ressenti', tone: 'success' }
}

/** Ce que le coach fait du ressenti, en une phrase. */
export function checkInCoachNote(state: DailyCheckInState | null): string {
  if (!state) return 'Renseigne ton énergie et ton bien-être : le coach ajuste la séance si besoin.'
  if (state.adaptation?.awaiting_athlete_decision) return 'Le coach propose d’adapter ta séance : à toi de choisir ci-dessous.'
  if (state.adaptation?.decision === 'accepted') return 'Ta séance du jour a été adaptée à ton ressenti.'
  if (state.adaptation?.decision === 'declined') return 'Tu as gardé ta séance prévue malgré la proposition du coach.'
  const { checkin } = state
  if (checkin.illness) return 'Le coach tient compte de ton état de santé.'
  if (checkin.unavailable) return 'Le coach sait que tu ne peux pas t’entraîner aujourd’hui.'
  return 'Rien à changer : le coach garde ta séance prévue.'
}
