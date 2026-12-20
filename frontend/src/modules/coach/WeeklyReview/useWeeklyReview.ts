import { useEffect, useState } from 'react'

import { fetchWeeklyReview, type WeeklyReview } from './weeklyReviewApi'

/** Charge le bilan de la semaine ; null tant qu'il n'y en a pas (ou en cas d'erreur). */
export function useWeeklyReview(): WeeklyReview | null {
  const [review, setReview] = useState<WeeklyReview | null>(null)
  useEffect(() => {
    let alive = true
    fetchWeeklyReview()
      .then(value => { if (alive) setReview(value) })
      .catch(() => { if (alive) setReview(null) })
    return () => { alive = false }
  }, [])
  return review
}
