import { useEffect } from 'react'
import type { ApiResponse } from '../../../core/api/types'
import { useRemembered } from '../../../core/cache/remembered'

export interface StepRow {
  kind: string
  label: string
  planned: string
  planned_target: string | null
  done: string
  heart_rate: string | null
  pace: string | null
  verdict: string
  note: string | null
}

export interface StepReviewData {
  source: string
  summary: string
  planned_total: string
  done_total: string
  notes: string[]
  rows: StepRow[]
}

export async function fetchStepReview(sessionId: string): Promise<StepReviewData | null> {
  const response = await fetch(`/api/training-sessions/${sessionId}/steps`)
  if (!response.ok) return null
  const data: ApiResponse<'/api/training-sessions/{session_id}/steps'> = await response.json()
  // FC douteuse : écartée par le serveur, dite en tête des remarques.
  if (data.review && data.heart_rate_issue) {
    return { ...data.review, notes: [`FC laissée de côté : ${data.heart_rate_issue}. Étapes jugées à l’allure et à la durée.`, ...data.review.notes] }
  }
  return data.review
}


/** Charge le débrief étape par étape ; rien tant qu'il n'est pas là. */
export function useStepReview(sessionId: string | null | undefined): StepReviewData | null {
  const [review, setReview] = useRemembered<StepReviewData | null>(`session-steps:${sessionId ?? ''}`, null)
  useEffect(() => {
    let alive = true
    if (!sessionId) return
    fetchStepReview(sessionId)
      .then(value => { if (alive) setReview(value) })
      .catch(() => { if (alive) setReview(null) })
    return () => { alive = false }
  }, [sessionId, setReview])
  return review
}
