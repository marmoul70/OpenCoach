/** Domicile de l'athlète (Profil perso), lu une fois et partagé par toutes les cartes. */

import { useEffect, useSyncExternalStore } from 'react'

export interface HomePlace {
  address: string
  latitude: number
  longitude: number
}

const URL = '/api/maps/home'
let home: HomePlace | null = null
let loaded = false
const listeners = new Set<() => void>()

function publish(next: HomePlace | null) {
  home = next
  loaded = true
  listeners.forEach(listener => listener())
}

function asHome(value: unknown): HomePlace | null {
  const place = value as Partial<HomePlace> | null
  return place && typeof place.latitude === 'number' && typeof place.longitude === 'number' && typeof place.address === 'string'
    ? { address: place.address, latitude: place.latitude, longitude: place.longitude }
    : null
}

async function refresh() {
  try {
    const response = await fetch(URL, { cache: 'no-store' })
    if (response.ok) publish(asHome(await response.json()))
    else publish(home)
  } catch {
    // Hors ligne : pas de maison sur la carte, rien de grave (la météo part sur la ville).
    publish(home)
  }
}

export async function saveHome(next: HomePlace): Promise<HomePlace> {
  const response = await fetch(URL, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) })
  if (!response.ok) throw new Error('Impossible d’enregistrer ton adresse.')
  const saved = await response.json() as HomePlace
  publish(saved)
  return saved
}

export async function deleteHome(): Promise<void> {
  const response = await fetch(URL, { method: 'DELETE' })
  if (!response.ok) throw new Error('Impossible de retirer ton adresse.')
  publish(null)
}

export function useHomePlace(): HomePlace | null {
  useEffect(() => { if (!loaded) void refresh() }, [])
  return useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => home)
}

/** Vrai une fois le domicile lu (présent ou non) : évite de partir sur la ville le temps du chargement. */
export function useHomeLoaded(): boolean {
  useEffect(() => { if (!loaded) void refresh() }, [])
  return useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => loaded)
}
