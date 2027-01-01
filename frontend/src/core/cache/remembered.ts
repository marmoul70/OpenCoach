/**
 * Dernières données connues d'un écran, gardées en mémoire : revenir sur une page
 * l'affiche tout de suite, la lecture habituelle la met ensuite à jour.
 *
 * `useRemembered` remplace `useState` pour une donnée lue sur le serveur. La clé nomme
 * la donnée (et son objet : « race-plan:<id> »). Rien n'est écrit sur l'appareil ; toute
 * action enregistrée vide la mémoire (`installRememberedReset`), pour ne jamais montrer
 * l'état d'avant, et une valeur d'hier ou de plus d'une heure n'est pas reprise.
 */

import { useCallback, useState } from 'react'

const MAX_AGE_MS = 60 * 60 * 1000
const MAX_ENTRIES = 200

/** Écritures sans effet sur ce que montrent les écrans. */
const NEUTRAL_WRITES = ['/api/problems', '/api/push', '/api/routes/leg', '/api/coach-ai/chat']

const store = new Map<string, { value: unknown, at: number }>()

function read(key: string): { value: unknown } | null {
  const entry = store.get(key)
  if (!entry) return null
  const now = new Date()
  if (now.getTime() - entry.at > MAX_AGE_MS || new Date(entry.at).toDateString() !== now.toDateString()) {
    store.delete(key)
    return null
  }
  return entry
}

function write(key: string, value: unknown, initial: unknown): void {
  store.delete(key)
  // Rien ou une erreur : on relira, sans prétendre connaître la réponse. Exception : une carte
  // qui part de `undefined` (chargement) et reçoit `null` n'a rien à montrer, elle reste cachée.
  if (value === undefined || (value === null && initial !== undefined)) return
  store.set(key, { value, at: Date.now() })
  if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string)
}

/** Vrai si une valeur est déjà connue : pas de squelette à montrer. */
export function isRemembered(key: string): boolean {
  return read(key) !== null
}

export function forgetRemembered(): void {
  store.clear()
}

type Update<T> = T | ((current: T) => T)

/** Comme `useState`, en repartant de la dernière valeur de `key`. Une autre clé = une autre donnée. */
export function useRemembered<T>(key: string, initial: T): [T, (update: Update<T>) => void] {
  const start = (): T => {
    const entry = read(key)
    return entry ? entry.value as T : initial
  }
  const [state, setState] = useState(() => ({ key, value: start() }))
  let current = state
  if (state.key !== key) {
    current = { key, value: start() }
    setState(current)
  }
  const set = useCallback((update: Update<T>) => {
    setState(previous => {
      // Réponse d'une donnée qu'on ne regarde plus : gardée pour plus tard, pas affichée.
      const base = previous.key === key ? previous.value : initial
      const value = typeof update === 'function' ? (update as (current: T) => T)(base) : update
      write(key, value, initial)
      return previous.key === key ? { key, value } : previous
    })
    // `initial` est une constante d'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [current.value, set]
}

let installed = false

/** Toute écriture réussie vide la mémoire (connexion, déconnexion et changement de compte compris). */
export function installRememberedReset(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  const original = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input, init)
    if (changesData(input, init)) forgetRemembered()
    return response
  }
}

export function changesData(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  if (method === 'GET' || method === 'HEAD') return false
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const { origin, pathname } = new URL(raw, window.location.href)
  return origin === window.location.origin
    && pathname.startsWith('/api/')
    && !NEUTRAL_WRITES.some(prefix => pathname.startsWith(prefix))
}
