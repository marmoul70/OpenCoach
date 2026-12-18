import { useEffect, useState } from 'react'

import { fetchActivityWeather, type ActivityWeatherResponse } from '../../../core/activities'

export interface ActivityWeatherState {
  data: ActivityWeatherResponse | null
  error: string | null
  loading: boolean
}

/** Conditions pendant la sortie (Open-Meteo), chargées une fois par sortie. */
export function useActivityWeather(activityId: string): ActivityWeatherState {
  const [state, setState] = useState<ActivityWeatherState>({ data: null, error: null, loading: true })
  useEffect(() => {
    let active = true
    setState({ data: null, error: null, loading: true })
    fetchActivityWeather(activityId)
      .then(data => { if (active) setState({ data, error: null, loading: false }) })
      .catch(reason => { if (active) setState({ data: null, error: reason instanceof Error ? reason.message : 'Météo indisponible.', loading: false }) })
    return () => { active = false }
  }, [activityId])
  return state
}
