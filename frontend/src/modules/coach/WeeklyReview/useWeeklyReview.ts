import { useEffect } from 'react'

import { fetchWeeklyReview, type WeeklyReview } from './weeklyReviewApi'
import { useRemembered } from '../../../core/cache/remembered'

/** Charge le bilan de la semaine ; null tant qu'il n'y en a pas (ou en cas d'erreur). */
export function useWeeklyReview(): WeeklyReview | null {
  const [review, setReview] = useRemembered<WeeklyReview | null>('weekly-review', null)
  useEffect(() => {
    let alive = true
    fetchWeeklyReview()
      .then(value => { if (alive) setReview(value) })
      .catch(() => { if (alive) setReview(null) })
    return () => { alive = false }
  }, [setReview])
  return review
}
