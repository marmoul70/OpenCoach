/** État de CoachIA pour ce compte, partagé par le bouton, le panneau et les Réglages. */

import { useEffect, useSyncExternalStore } from 'react'

import { COACH_IA_CHANGED, fetchCoachIaStatus, type CoachIaStatus } from './coachIaApi'


let status: CoachIaStatus | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function publish(next: CoachIaStatus | null) {
  status = next
  listeners.forEach(listener => listener())
}

export function reloadCoachIaStatus(): Promise<void> {
  loading = fetchCoachIaStatus()
    .then(publish)
    // Serveur injoignable : CoachIA reste caché, sans message.
    .catch(() => publish(status))
    .finally(() => { loading = null })
  return loading
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

if (typeof window !== 'undefined') {
  window.addEventListener(COACH_IA_CHANGED, () => { void reloadCoachIaStatus() })
}

/** `null` tant que l'état n'est pas connu. */
export function useCoachIaStatus(): CoachIaStatus | null {
  const value = useSyncExternalStore(subscribe, () => status, () => status)
  useEffect(() => {
    if (status === null && loading === null) void reloadCoachIaStatus()
  }, [])
  return value
}

/** Pour les tests : repart d'un état inconnu. */
export function resetCoachIaStatus(): void {
  status = null
  loading = null
}
