/** Événement émis quand un compte de montre (COROS, Intervals.icu) est relié, réglé ou débranché. */
export const WATCH_LINKS_CHANGED_EVENT = 'opencoach:watch-links-changed'

/** Laisse passer la réponse, puis prévient les écrans qui gardent l'état des comptes reliés. */
export function thenWatchLinksChanged<T>(work: Promise<T>): Promise<T> {
  return work.then(value => {
    window.dispatchEvent(new Event(WATCH_LINKS_CHANGED_EVENT))
    return value
  })
}
