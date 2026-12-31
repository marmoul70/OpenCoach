/** Recherche globale : données cherchées par le serveur, pages et aide par l'écran. */

import type { ApiResponse } from '../../core/api/types'

export interface SearchHit {
  title: string
  subtitle: string | null
  date: string | null
  path: string
  /** Pertinence (plus grand = mieux), pour ranger les catégories entre elles. */
  score?: number
}

export interface SearchCategory {
  key: string
  label: string
  total: number
  items: SearchHit[]
}

export async function fetchSearch(query: string, signal?: AbortSignal, limit = 6): Promise<SearchCategory[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  const response = await fetch(`/api/search?${params}`, { signal })
  if (!response.ok) throw new Error('Recherche indisponible.')
  // Type du serveur (généré) : une réponse qui change casse la compilation.
  const body: ApiResponse<'/api/search'> = await response.json()
  return body.categories
}

export const OPEN_SEARCH_EVENT = 'opencoach:open-search'

export function openSearch(): void {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))
}

/** Aller à une adresse de l'application sans recharger. */
export function goTo(path: string): void {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function shortDate(value: string, today = new Date()): string {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const text = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(year !== today.getFullYear() ? { year: 'numeric' } : {}) })
  return text.replace(/\.$/, '')
}
