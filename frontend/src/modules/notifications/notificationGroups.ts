/**
 * Notifications rangées par jour, filtres par type, heure lisible et bouton
 * qui mène où il faut. Règles pures, testées.
 */

import type { AppNotification } from './notificationsApi'


export type NotificationFilter = 'all' | 'unread' | 'coaching' | 'training' | 'system'

export const FILTERS: { key: NotificationFilter, label: string }[] = [
  { key: 'all', label: 'Toutes' },
  { key: 'unread', label: 'Non lues' },
  { key: 'coaching', label: 'Coach' },
  { key: 'training', label: 'Entraînement' },
  { key: 'system', label: 'Système' },
]

export type NotificationKind = 'coaching' | 'training' | 'system'

export function kindOf(item: AppNotification): NotificationKind {
  if (item.category === 'training' || item.category === 'coaching') return item.category
  return 'system'
}

export const KIND_LABELS: Record<NotificationKind, string> = {
  coaching: 'Coach',
  training: 'Entraînement',
  system: 'Système',
}

export function matches(item: AppNotification, filter: NotificationFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'unread') return !item.read_at
  return kindOf(item) === filter
}

/** Écart en jours calendaires entre la date et aujourd'hui (0 = aujourd'hui). */
function daysAgo(date: Date, now: Date): number {
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  return Math.round((start(now) - start(date)) / 86_400_000)
}

export interface NotificationGroup {
  label: string
  items: AppNotification[]
}

/** Aujourd'hui, Hier, Cette semaine (7 jours), puis par mois (« Novembre 2026 »). */
export function groupByDay(items: AppNotification[], now: Date): NotificationGroup[] {
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
  const groups: NotificationGroup[] = []
  for (const item of items) {
    const date = new Date(item.created_at)
    const ago = daysAgo(date, now)
    const raw = ago <= 0 ? 'Aujourd’hui' : ago === 1 ? 'Hier' : ago < 7 ? 'Cette semaine' : month.format(date)
    const label = raw.charAt(0).toUpperCase() + raw.slice(1)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
  }
  return groups
}

/** 9:00 aujourd'hui et hier, jour de la semaine ensuite, date au-delà. */
export function shortTime(value: string, now: Date): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const ago = daysAgo(date, now)
  if (ago <= 1) return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
  if (ago < 7) return new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date)
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(date)
}

/** « Coach · aujourd'hui 9:00 », pour le panneau. */
export function fullTime(value: string, now: Date): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const time = `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
  const ago = daysAgo(date, now)
  if (ago <= 0) return `aujourd’hui ${time}`
  if (ago === 1) return `hier ${time}`
  return `${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)} à ${time}`
}

/** Bouton du message : où mène son adresse. null si elle ne mène nulle part d'utile. */
export function destinationLabel(url: string | null): string | null {
  if (!url) return null
  const path = url.split('?')[0]
  if (path.startsWith('/training/') || url.includes('session=')) return 'Voir la séance'
  if (path === '/training') return 'Voir le plan'
  if (path.startsWith('/activities')) return 'Voir la sortie'
  if (url.includes('feedback=1')) return 'Lire la réponse'
  if (url.includes('section=messages')) return 'Lire le message'
  if (url.includes('section=invitations')) return 'Voir la demande'
  if (path.startsWith('/admin')) return 'Ouvrir le journal'
  if (path.startsWith('/settings')) return 'Ouvrir les réglages'
  if (path === '/feeling') return 'Noter mon ressenti'
  if (path === '/nutrition') return 'Voir le stock'
  if (path.startsWith('/races')) return 'Voir la course'
  if (path === '/health') return 'Voir ma forme'
  if (path === '/progression') return 'Voir ma progression'
  if (path === '/season') return 'Voir le bilan'
  if (path === '/') return 'Voir la forme du jour'
  return 'Ouvrir'
}
