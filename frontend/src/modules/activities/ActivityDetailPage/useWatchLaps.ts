/**
 * Tours gardés par la montre COROS, pour une sortie dont le détail (fichier FIT) manque :
 * COROS ne donne plus le fichier au-delà de trois mois environ, mais garde les tours.
 */

import type { ApiResponse } from '../../../core/api/types'
import { useEffect } from 'react'

import type { ActivityDetailResponse, ActivityLap } from '../../../core/activities'
import { useRemembered } from '../../../core/cache/remembered'

export function useWatchLaps(detail: ActivityDetailResponse): ActivityLap[] {
  const needed = !detail.detail?.available && detail.provider === 'coros'
  const [laps, setLaps] = useRemembered<ActivityLap[]>(`watch-laps:${detail.id}`, [])

  useEffect(() => {
    if (!needed) return
    let active = true
    fetch(`/api/activities/${encodeURIComponent(detail.id)}/watch-laps`)
      .then(response => (response.ok ? response.json() as Promise<ApiResponse<'/api/activities/{activity_id}/watch-laps'>> : { laps: [] }))
      .then(data => { if (active) setLaps(data.laps) })
      .catch(() => { if (active) setLaps([]) })
    return () => { active = false }
  }, [detail.id, needed, setLaps])

  return needed ? laps : []
}
