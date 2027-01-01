/** Matériel de l'athlète (hors chaussures, vélos, montres) et matériel conseillé par course. */

import { fromServer, type ApiResponse } from '../api/types'

export interface GearCategory {
  key: string
  label: string
}

export interface GearItem {
  id: string
  category: string
  category_label: string
  name: string
  brand: string | null
  notes: string | null
  size?: string | null
  load_kg?: number | null
  band_level?: string | null
  active: boolean
}

export interface GearInput {
  category: string
  name: string
  brand?: string | null
  notes?: string | null
  size?: string | null
  /** Renfo : poids (haltères, kettlebell) ou résistance (light, medium, strong, extra) ; absents = inchangés. */
  load_kg?: number | null
  band_level?: string | null
  active?: boolean
}

export type GearLevel = 'essential' | 'advised' | 'useful'

export interface RaceGearItem {
  category: string
  label: string
  level: GearLevel
  reason: string
  often_mandatory: boolean
  owned: string[]
}

export interface RaceGear {
  duration_minutes: number
  weather_used: boolean
  items: RaceGearItem[]
}

async function json<T>(response: Response, message: string): Promise<T> {
  if (!response.ok) {
    let detail = message
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      // Réponse sans JSON : message par défaut.
    }
    throw new Error(detail)
  }
  return response.json() as Promise<T>
}

export async function fetchGearCategories(): Promise<GearCategory[]> {
  return json(await fetch('/api/equipment/gear/categories'), 'Catégories indisponibles.')
}

export async function fetchGear(): Promise<GearItem[]> {
  return json(await fetch('/api/equipment/gear'), 'Matériel indisponible.')
}

export async function createGear(input: GearInput): Promise<GearItem> {
  return json(
    await fetch('/api/equipment/gear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
    'Impossible d’ajouter ce matériel.',
  )
}

export async function updateGear(id: string, input: GearInput): Promise<GearItem> {
  return json(
    await fetch(`/api/equipment/gear/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
    'Impossible de modifier ce matériel.',
  )
}

export async function deleteGear(id: string): Promise<void> {
  const response = await fetch(`/api/equipment/gear/${id}`, { method: 'DELETE' })
  if (!response.ok) throw new Error('Impossible de supprimer ce matériel.')
}

export async function fetchRaceGear(raceId: string): Promise<RaceGear> {
  return fromServer<RaceGear>(await json<ApiResponse<'/api/races/{race_id}/gear'>>(
    await fetch(`/api/races/${raceId}/gear`), 'Matériel conseillé indisponible.',
  ))
}
