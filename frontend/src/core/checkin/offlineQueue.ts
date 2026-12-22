/**
 * Ressenti noté sans réseau (en montagne, dans le métro) : gardé sur le
 * téléphone et envoyé dès que le réseau revient. Le serveur enregistre le
 * ressenti du jour même : une note restée d'un autre jour est abandonnée,
 * jamais datée d'aujourd'hui.
 */

import type { SaveDailyCheckInPayload } from './api'

const KEY = 'opencoach.pendingCheckin'
export const CHECKIN_SYNCED_EVENT = 'opencoach:checkin-synced'

interface Pending {
  day: string
  payload: SaveDailyCheckInPayload
}

export function localDay(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** Un échec dû au réseau (et non un refus du serveur). */
export function isNetworkFailure(error: unknown, online: boolean = navigator.onLine): boolean {
  return !online || error instanceof TypeError
}

export function queueCheckIn(payload: SaveDailyCheckInPayload, now: Date = new Date()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day: localDay(now), payload } satisfies Pending))
  } catch {
    // Stockage plein ou interdit : rien à garder.
  }
}

/** La note en attente pour aujourd'hui, s'il y en a une (une note d'un autre jour est effacée). */
export function pendingCheckIn(now: Date = new Date()): SaveDailyCheckInPayload | null {
  let pending: Pending | null = null
  try {
    pending = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Pending | null
  } catch {
    pending = null
  }
  if (!pending?.payload) return null
  if (pending.day !== localDay(now)) {
    clearPendingCheckIn()
    return null
  }
  return pending.payload
}

export function clearPendingCheckIn(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // rien
  }
}

let flushing: Promise<boolean> | null = null

/** Envoie la note en attente ; vrai si elle est partie. */
export function flushPendingCheckIn(send: (payload: SaveDailyCheckInPayload) => Promise<unknown>): Promise<boolean> {
  if (flushing) return flushing
  const payload = pendingCheckIn()
  if (!payload) return Promise.resolve(false)
  flushing = send(payload)
    .then(() => {
      clearPendingCheckIn()
      window.dispatchEvent(new Event(CHECKIN_SYNCED_EVENT))
      return true
    })
    .catch(() => false)
    .finally(() => { flushing = null })
  return flushing
}
