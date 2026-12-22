/** Ouvre le panneau de CoachIA depuis n'importe où, avec ou sans question déjà posée. */

export const OPEN_COACH_IA_EVENT = 'opencoach:open-coach-ia'

export interface CoachIaAsk {
  question: string
}

/** Sans question : ouvre la discussion. Avec : nouvelle conversation, question envoyée tout de suite. */
export function openCoachIa(question?: string) {
  window.dispatchEvent(new CustomEvent<CoachIaAsk | null>(OPEN_COACH_IA_EVENT, { detail: question ? { question } : null }))
}
