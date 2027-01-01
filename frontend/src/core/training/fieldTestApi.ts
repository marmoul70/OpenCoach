/** Tests de terrain : programmer, lire le résultat, l'appliquer après validation. */

import { fromServer, type ApiResponse } from '../api/types'

export interface FieldTestResult {
  vma_kmh: number | null
  threshold_heart_rate: number | null
  threshold_pace_seconds_per_km: number | null
  distance_m: number | null
  max_heart_rate: number | null
}

export interface FieldTestStatus {
  test: 'half_cooper' | 'threshold_30_min'
  title: string
  metric: string
  status: 'waiting_activity' | 'unreadable' | 'result'
  applied: boolean
  current_vma_kmh: number | null
  current_threshold_heart_rate: number | null
  result?: FieldTestResult
  /** Ce que la validation changera dans le profil (VMA, FC max, seuils, zones). */
  changes?: string[]
}

async function detail(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => null) as { detail?: string } | null
  throw new Error(body?.detail ?? fallback)
}

export async function scheduleFieldTest(test: string, date: string): Promise<string> {
  const response = await fetch('/api/coach/field-tests', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test, date }),
  })
  if (!response.ok) return detail(response, 'Impossible de programmer le test.')
  const body: ApiResponse<'/api/coach/field-tests', 'post'> = await response.json()
  return body.session_id
}

export async function fetchFieldTest(sessionId: string): Promise<FieldTestStatus> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}/field-test`)
  if (!response.ok) return detail(response, 'Résultat indisponible.')
  const body: ApiResponse<'/api/training-sessions/{session_id}/field-test'> = await response.json()
  return fromServer<FieldTestStatus>(body)
}

export async function applyFieldTest(sessionId: string): Promise<FieldTestStatus> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}/field-test/apply`, { method: 'POST' })
  if (!response.ok) return detail(response, 'Impossible d’appliquer le résultat.')
  const body: ApiResponse<'/api/training-sessions/{session_id}/field-test/apply', 'post'> = await response.json()
  return fromServer<FieldTestStatus>(body)
}

export interface TestSuggestion {
  test: 'half_cooper' | 'threshold_30_min'
  title: string
  /** Null au démarrage tant que les sorties de préparation ne sont pas faites. */
  date: string | null
  replaces_session_id: string | null
  why: string
  last_tested: string | null
  runs_done: number | null
  runs_needed: number | null
}

/** Test conseillé par le coach (semaine allégée), ou null. Jamais posé sans l'athlète. */
export async function fetchTestSuggestion(): Promise<TestSuggestion | null> {
  const response = await fetch('/api/coach/test-suggestion')
  if (!response.ok) return null
  const body: ApiResponse<'/api/coach/test-suggestion'> = await response.json()
  return fromServer<TestSuggestion | null>(body.suggestion)
}
