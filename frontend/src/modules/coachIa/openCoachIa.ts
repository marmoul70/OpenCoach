/** Ouvre le panneau de CoachIA depuis n'importe où (en-tête du téléphone…). */

export const OPEN_COACH_IA_EVENT = 'opencoach:open-coach-ia'

export function openCoachIa() {
  window.dispatchEvent(new Event(OPEN_COACH_IA_EVENT))
}
