/** Renfo en option : seconde séance proposée par le coach, jamais imposée. */

import type { ApiResponse } from '../../core/api/types'

export interface OptionalStrength {
  date: string
  title: string
  zones: string[]
  minutes: number
  reason: string
}

export const OPTIONAL_DISMISS_KEY = 'opencoach.optionalStrength.dismissed'
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

/** Lundi de la semaine du jour proposé : « Pas cette semaine » vaut pour toute la semaine. */
export function weekKey(isoDate: string): string {
  const day = new Date(`${isoDate}T12:00:00`)
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

export function dayLine(isoDate: string, today: Date = new Date()): string {
  const day = new Date(`${isoDate}T12:00:00`)
  const sameDay = (other: Date) => other.getFullYear() === day.getFullYear() && other.getMonth() === day.getMonth() && other.getDate() === day.getDate()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  if (sameDay(today)) return 'Aujourd’hui'
  if (sameDay(tomorrow)) return 'Demain'
  const name = DAY_NAMES[day.getDay()]
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${day.getDate()}`
}

export async function fetchOptionalStrength(): Promise<OptionalStrength | null> {
  const response = await fetch('/api/coach/strength/optional', { credentials: 'include' })
  if (!response.ok) return null
  const body: ApiResponse<'/api/coach/strength/optional'> = await response.json()
  return body.suggestion
}

export async function addOptionalStrength(): Promise<{ id: string }> {
  const response = await fetch('/api/coach/strength/optional', { method: 'POST', credentials: 'include' })
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof detail?.detail === 'string' ? detail.detail : 'Séance non ajoutée.')
  }
  const body: ApiResponse<'/api/coach/strength/optional', 'post'> = await response.json()
  return body
}
