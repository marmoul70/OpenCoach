/**
 * Reprise après blessure ou maladie : arrêt déclaré, paliers validés
 * par l'athlète, feu vert final.
 */

export interface ReturnStep {
  index: number
  title: string
  volume_share: number
  weekly_minutes: number | null
  longest_run_minutes: number | null
  sessions: string
  guidance: string[]
  state: 'done' | 'current' | 'locked'
}

export interface ReturnPlan {
  constraint_id: string
  kind: 'injury' | 'illness'
  status: 'stopped' | 'returning' | 'final_check' | 'completed'
  start_date: string
  end_date: string
  disruption_days: number
  usual_weekly_minutes: number | null
  steps: ReturnStep[]
  current_step: number | null
  can_validate: boolean
  validate_from: string | null
  setbacks: number
  requires_clearance: boolean
  symptoms_free: boolean | null
  feels_ready: boolean | null
  clearance_confirmed: boolean | null
  completed_on: string | null
  headline: string
  advice: string[]
  notes: string | null
}

export const RETURN_UPDATED_EVENT = 'opencoach:return-to-training-updated'

const BASE = '/api/coach/return-to-training'


async function request(path: string, body?: unknown): Promise<ReturnPlan | null> {
  const response = await fetch(`${BASE}${path}`, body === undefined && path === ''
    ? undefined
    : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })

  if (!response.ok) {
    let detail = 'Action impossible pour le moment.'
    try {
      const data = await response.json()
      if (typeof data?.detail === 'string') detail = data.detail
    } catch {
      // Réponse sans JSON : message générique.
    }
    throw new Error(detail)
  }

  const data = await response.json() as { plan: ReturnPlan | null }
  if (path !== '') window.dispatchEvent(new Event(RETURN_UPDATED_EVENT))
  return data.plan
}


export function fetchReturnPlan(): Promise<ReturnPlan | null> {
  return request('')
}


export function declareStop(payload: {
  kind: 'injury' | 'illness'
  start_date: string
  expected_end_date: string
  notes: string | null
}): Promise<ReturnPlan | null> {
  return request('/declare', payload)
}


export function markRecovered(id: string): Promise<ReturnPlan | null> {
  return request(`/${id}/recovered`, {})
}


export function extendStop(id: string, endDate: string): Promise<ReturnPlan | null> {
  return request(`/${id}/extend`, { end_date: endDate })
}


export function recordStep(id: string, ok: boolean): Promise<ReturnPlan | null> {
  return request(`/${id}/step`, { ok })
}


export function recordFinalCheck(id: string, answers: {
  symptoms_free: boolean
  feels_ready: boolean
  clearance_confirmed: boolean | null
}): Promise<ReturnPlan | null> {
  return request(`/${id}/final-check`, answers)
}


export function isoDate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${value.getFullYear()}-${month}-${day}`
}


export function addDays(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + days)
  return isoDate(date)
}


export function longDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}


export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`
}
