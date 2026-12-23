import type { GuidedPace } from '../training/GuidedStrength/guidedSteps'

import type { HiitSession } from './routinesApi'

/** Rythme d'un circuit HIIT : chrono qui repart seul, pause plus longue entre deux tours. */
export function hiitPace(session: HiitSession): GuidedPace {
  return {
    restSeconds: session.rest_seconds,
    roundRestSeconds: session.round_rest_seconds || session.rest_seconds,
    flowing: true,
    circuit: true,
    summary: true,
    restLabel: 'Récupère',
    readyLabel: 'C’est reparti',
    stepDoneLabel: 'Fait',
    doneText: 'Séance à la carte : elle ne compte pas dans ton programme. Bois, marche deux minutes, et partage l’image si tu veux.',
  }
}
