/** Recherche globale : ordre des catégories, mots surlignés, dernières recherches (règles pures). */

import { normalize } from '../activities/ActivityPage/search'
import type { SearchCategory } from './searchApi'

function best(category: SearchCategory): number {
  return Math.max(0, ...category.items.map(hit => hit.score ?? 0))
}

/** Catégories rangées par leur meilleur résultat (à égalité, l'ordre reçu). */
export function orderCategories(categories: SearchCategory[]): SearchCategory[] {
  return categories
    .map((category, index) => ({ category, index, score: best(category) }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(item => item.category)
}

/** Morceaux d'un titre avec les mots tapés repérés (sans accents ni majuscules). */
export function highlightParts(text: string, query: string): { text: string, match: boolean }[] {
  const tokens = normalize(query).split(/\s+/).filter(token => token.length >= 2)
  if (!tokens.length) return [{ text, match: false }]
  // Un caractère normalisé par caractère du texte : les positions restent les mêmes.
  const flat = [...text].map(char => normalize(char).charAt(0) || char.toLowerCase()).join('')
  const marks = new Array<boolean>(text.length).fill(false)
  for (const token of tokens) {
    let from = 0
    for (;;) {
      const at = flat.indexOf(token, from)
      if (at < 0) break
      const startsWord = at === 0 || !/[a-z0-9]/.test(flat[at - 1])
      if (startsWord) for (let index = at; index < at + token.length; index += 1) marks[index] = true
      from = at + 1
    }
  }
  const chars = [...text]
  const parts: { text: string, match: boolean }[] = []
  chars.forEach((char, index) => {
    const last = parts.at(-1)
    if (last && last.match === marks[index]) last.text += char
    else parts.push({ text: char, match: marks[index] })
  })
  return parts
}

const RECENT_KEY = 'opencoach.search.recent'

export function recentSearches(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}

export function rememberSearch(query: string): void {
  const text = query.trim()
  if (text.length < 2) return
  const list = [text, ...recentSearches().filter(item => normalize(item) !== normalize(text))].slice(0, 6)
  try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(list)) } catch { /* stockage indisponible */ }
}

export function forgetSearches(): void {
  try { window.localStorage.removeItem(RECENT_KEY) } catch { /* stockage indisponible */ }
}
