/** Catalogue des exercices (moteur) et matériel de renforcement du profil. */

import { fromServer, type ApiResponse } from '../../../core/api/types'

export interface CatalogExercise {
  name: string
  pattern: string
  muscles: Record<string, number>
  primary: string[]
  level: number
  equipment: string[]
  unilateral: boolean
  impact: boolean
  joints: string[]
  easier: string | null
  harder: string | null
  dose: 'reps' | 'time' | 'distance'
  tags: string[]
  how: string | null
  avoid: string | null
  breath: string
  /** Autres noms pour la recherche (« fente bulgare », « pull-up »…). */
  aliases?: string[]
}

export interface CatalogLabels {
  patterns: Record<string, string>
  muscles: Record<string, string>
  equipment: Record<string, string>
  joints: Record<string, string>
  tags: Record<string, string>
  levels: Record<string, string>
}

export interface ExerciseCatalog {
  exercises: CatalogExercise[]
  labels: CatalogLabels
}

export async function fetchExerciseCatalog(): Promise<ExerciseCatalog> {
  const response = await fetch('/api/coach/exercises', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de charger les exercices.')
  const body: ApiResponse<'/api/coach/exercises'> = await response.json()
  return fromServer<ExerciseCatalog>(body)
}

export async function fetchStrengthEquipment(): Promise<string[]> {
  const response = await fetch('/api/profile/strength-equipment', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de lire ton matériel.')
  const body: ApiResponse<'/api/profile/strength-equipment'> = await response.json()
  return body.equipment
}

export async function saveStrengthEquipment(equipment: string[]): Promise<string[]> {
  const response = await fetch('/api/profile/strength-equipment', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ equipment }),
  })
  if (!response.ok) throw new Error('Matériel non enregistré.')
  const body: ApiResponse<'/api/profile/strength-equipment', 'put'> = await response.json()
  return body.equipment
}
