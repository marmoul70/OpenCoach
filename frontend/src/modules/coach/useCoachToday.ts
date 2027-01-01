import {
  useEffect,
  useState,
} from 'react'

import {
  CoachTodayUnavailableError,
  fetchCoachToday,
} from '../../core/coach/api'

import {
  TRAINING_SESSION_UPDATED_EVENT,
} from '../../core/events'

import type {
  CoachToday,
} from './types'
import { isRemembered, useRemembered } from '../../core/cache/remembered'


interface CoachTodayState {
  coach: CoachToday | null
  loading: boolean
  unavailable: boolean
  error: string | null
  /** Relance le chargement après une erreur. */
  retry: () => void
}


export function useCoachToday(): CoachTodayState {
  const [coach, setCoach] = useRemembered<CoachToday | null>('coach-today', null)

  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered('coach-today')

  const [
    unavailable,
    setUnavailable,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const result =
          await fetchCoachToday()

        if (!active) {
          return
        }

        setCoach(result)
        setUnavailable(false)
        setError(null)
      } catch (caught) {
        if (!active) {
          return
        }

        if (
          caught
          instanceof CoachTodayUnavailableError
        ) {
          setCoach(null)
          setUnavailable(true)
          setError(null)

          return
        }

        setCoach(null)
        setUnavailable(false)

        setError(
          caught instanceof Error
            ? caught.message
            : 'Erreur inconnue.',
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()

    // Séance inversée ou annulée : le conseil du jour change.
    const reload = () => void load()
    window.addEventListener(TRAINING_SESSION_UPDATED_EVENT, reload)

    return () => {
      active = false
      window.removeEventListener(TRAINING_SESSION_UPDATED_EVENT, reload)
    }
  }, [attempt, setCoach])

  return {
    coach,
    loading,
    unavailable,
    error,
    retry: () => {
      setLoading(true)
      setAttempt(value => value + 1)
    },
  }
}
