/** Filtres de la rubrique Messages. */

import type { AdminFeedbackMessage } from '../feedback/feedbackApi'

export type Filter = 'all' | 'unread' | 'problem' | 'idea'
export const FILTERS: { id: Filter, label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'unread', label: 'Non lus' },
  { id: 'problem', label: 'Problèmes' },
  { id: 'idea', label: 'Idées' },
]

export function visibleMessages(messages: AdminFeedbackMessage[], filter: Filter): AdminFeedbackMessage[] {
  if (filter === 'unread') return messages.filter(item => !item.read)
  if (filter === 'all') return messages
  return messages.filter(item => item.kind === filter)
}
