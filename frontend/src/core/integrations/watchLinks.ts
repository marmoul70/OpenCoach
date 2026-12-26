/**
 * Comptes reliés pour recevoir les séances sur la montre : COROS directement,
 * ou une autre montre (Garmin, Suunto, Polar…) par Intervals.icu.
 * Lu une fois et gardé une minute : tous les menus de séance le partagent.
 */

import { useEffect, useState } from 'react'

import { fetchIntervalsConnection } from './api'
import { fetchCorosConnection } from './coros'

export interface WatchLinks {
  coros: boolean
  intervals: boolean
}

const KEEP_MS = 60 * 1000
let cached: { at: number; value: Promise<WatchLinks> } | null = null

export function fetchWatchLinks(): Promise<WatchLinks> {
  if (cached && Date.now() - cached.at < KEEP_MS) return cached.value
  const value = Promise.all([
    fetchCorosConnection().then(connection => connection.connected && connection.enabled).catch(() => false),
    fetchIntervalsConnection().then(connection => connection.enabled && connection.api_key_configured).catch(() => false),
  ]).then(([coros, intervals]) => ({ coros, intervals }))
  cached = { at: Date.now(), value }
  return value
}

/** À appeler quand un compte est relié ou débranché. */
export function forgetWatchLinks(): void {
  cached = null
}

/** null tant que la lecture n'est pas finie. */
export function useWatchLinks(): WatchLinks | null {
  const [links, setLinks] = useState<WatchLinks | null>(null)
  useEffect(() => {
    let alive = true
    void fetchWatchLinks().then(value => { if (alive) setLinks(value) })
    return () => { alive = false }
  }, [])
  return links
}
