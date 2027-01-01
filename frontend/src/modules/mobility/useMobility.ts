import { useEffect } from 'react'

import { fetchMobility, MOBILITY_CHANGED, type MobilityWeek } from './mobilityApi'
import { useRemembered } from '../../core/cache/remembered'

/** Souplesse de la semaine de `date` ; `version` : à relire quand les séances changent. */
export function useMobility(date: string | undefined, version: string): MobilityWeek | null {
  const [week, setWeek] = useRemembered<MobilityWeek | null>(`mobility:${date ?? ''}`, null)

  useEffect(() => {
    if (!date) return
    let active = true
    const load = () => {
      fetchMobility(date)
        .then(value => { if (active) setWeek(Array.isArray(value?.routines) ? value : null) })
        // Proposition facultative : sans réponse, la page s'en passe.
        .catch(() => { if (active) setWeek(null) })
    }
    load()
    window.addEventListener(MOBILITY_CHANGED, load)
    return () => {
      active = false
      window.removeEventListener(MOBILITY_CHANGED, load)
    }
  }, [date, version, setWeek])

  return week
}
