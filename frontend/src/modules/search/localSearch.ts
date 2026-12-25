/** Pages et rubriques d'aide trouvées par la recherche globale (sans serveur). */

import { pathForPage } from '../../app/routes'
import { ACCOUNT_LINKS, GROUPS, HELP_LINK, TABS } from '../../components/navigation/menu'
import { normalize } from '../activities/ActivityPage/search'
import { HELP_TOPICS } from '../help/content'
import type { SearchCategory, SearchHit } from './searchApi'

function matches(query: string, text: string): number {
  const tokens = normalize(query).split(/\s+/).filter(Boolean)
  if (!tokens.length) return 0
  const body = normalize(text)
  const words = body.split(/[^a-z0-9]+/)
  let total = 0
  for (const token of tokens) {
    if (!body.includes(token)) return 0
    total += words.some(word => word.startsWith(token)) ? 3 : 1
  }
  return total
}

function ranked(hits: { hit: SearchHit, score: number }[], key: string, label: string, limit: number): SearchCategory[] {
  if (!hits.length) return []
  hits.sort((left, right) => right.score - left.score)
  return [{ key, label, total: hits.length, items: hits.slice(0, limit).map(item => ({ ...item.hit, score: item.score })) }]
}

export function searchPages(query: string, isAdmin: boolean, limit = 6): SearchCategory[] {
  const items = [
    ...TABS,
    ...GROUPS.flatMap(group => group.items),
    ...ACCOUNT_LINKS,
    HELP_LINK,
    { page: 'settings' as const, label: 'Réglages' },
    { page: 'notifications' as const, label: 'Notifications' },
    ...(isAdmin ? [{ page: 'admin' as const, label: 'Administration' }] : []),
  ]
  const seen = new Set<string>()
  const hits = items.flatMap(item => {
    const path = pathForPage(item.page)
    if (seen.has(path)) return []
    seen.add(path)
    const score = matches(query, item.label) * 2 || matches(query, `${item.label} ${item.page}`)
    return score ? [{ hit: { title: item.label, subtitle: null, date: null, path }, score }] : []
  })
  return ranked(hits, 'pages', 'Pages', limit)
}

export function searchHelp(query: string, isAdmin: boolean, limit = 6): SearchCategory[] {
  const hits = HELP_TOPICS
    .filter(topic => isAdmin || !topic.adminOnly)
    .flatMap(topic => {
      // Le titre de la rubrique compte plus que le détail.
      const title = matches(query, `${topic.label} ${topic.description}`) * 2
      const entries = (topic.see ?? []).map(([term, text]) => ({ term, score: matches(query, `${term} ${text}`) }))
      const best = entries.reduce((top, entry) => entry.score > top.score ? entry : top, { term: '', score: 0 })
      const guide = (topic.guides ?? []).find(item => matches(query, `${item.title} ${item.steps.join(' ')}`))
      const score = Math.max(title, best.score, guide ? 2 : 0)
      if (!score) return []
      const subtitle = title >= best.score ? topic.description : best.term || guide?.title || topic.description
      return [{ hit: { title: topic.label, subtitle, date: null, path: `/help?section=${topic.id}` }, score }]
    })
  return ranked(hits, 'help', 'Documentation', limit)
}
