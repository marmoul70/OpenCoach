/** Page ouverte quand l'athlète écrit : CoachIA comprend « cette séance », « cette sortie »… */

import { parseActivityPath } from '../activities/activityRoute'
import { parseRacePath } from '../races/raceRoute'
import { parseSessionPath } from '../training/sessionRoute'
import type { PageContext } from './coachIaApi'


export function pageContext(location: Pick<Location, 'pathname'>): PageContext {
  const { pathname } = location
  const session = parseSessionPath(pathname)
  if (session) return { kind: 'session', id: session }
  const race = parseRacePath(pathname)
  if (race) return { kind: 'race', id: race }
  const activity = parseActivityPath(pathname)
  if (activity) return { kind: 'activity', id: activity.providerActivityId, provider: activity.provider }
  return { kind: 'page', path: pathname.slice(0, 200) }
}

/** Phrase courte affichée au-dessus du champ, pour dire ce que CoachIA voit. */
export function pageLabel(context: PageContext): string | null {
  switch (context.kind) {
    case 'session': return 'Tu parles de la séance ouverte.'
    case 'race': return 'Tu parles de la course ouverte.'
    case 'activity': return 'Tu parles de la sortie ouverte.'
    default: return null
  }
}

/** Clé d'une séance, sortie ou course : la discussion ouverte depuis elle y est reprise. */
export function pageKey(context: PageContext): string | null {
  if (context.kind === 'page' || !context.id) return null
  return [context.kind, context.provider ?? '', context.id].join(':')
}
