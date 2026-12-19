/**
 * Réglages d'un coup d'œil : l'état de chaque rubrique en une tuile.
 * Règles pures, sans appel au serveur.
 */

import type { CorosConnection, IntervalsConnection } from '../../../core/integrations'
import type { NotificationKindPreference } from '../../notifications/notificationPreferencesApi'
import { formatRelativeSyncTime } from '../IntervalsSection/utils'

export type SettingsPage = 'location' | 'maps' | 'appearance' | 'coros' | 'intervals' | 'strava' | 'notifications' | 'calendar'
export type Theme = 'light' | 'dark' | 'system'
export type Tone = 'ok' | 'warn' | 'off'

export interface TileState {
  value: string
  sub: string
  badge?: { label: string, tone: Tone }
}

/** « Il y a 12 min » → « il y a 12 min » au milieu d'une phrase. */
const relative = (value: string) => {
  const text = formatRelativeSyncTime(value)
  return text.charAt(0).toLowerCase() + text.slice(1)
}

export function corosTile(connection: CorosConnection | null | undefined): TileState {
  if (connection === undefined) return { value: 'Chargement…', sub: 'Montre COROS' }
  if (!connection || !connection.connected) {
    return { value: 'Non connecté', sub: 'Connecte ta montre pour importer tes sorties', badge: { label: 'À connecter', tone: 'off' } }
  }
  if (!connection.enabled) return { value: 'En pause', sub: 'Aucune synchronisation automatique', badge: { label: 'En pause', tone: 'off' } }
  const last = connection.activities_synced_at ?? connection.last_synced_at
  const overdue = (connection.sync_overdue_hours ?? 0) > 0
  const health = connection.sync_interval_hours > 0 ? `santé toutes les ${connection.sync_interval_hours} h` : 'santé à la demande'
  return {
    value: last ? `Synchronisé ${relative(last)}` : 'Jamais synchronisé',
    sub: `Sorties toutes les 15 min · ${health}`,
    badge: overdue ? { label: 'En retard', tone: 'warn' } : { label: 'Connecté', tone: 'ok' },
  }
}

export function intervalsTile(connection: IntervalsConnection | null | undefined): TileState {
  if (connection === undefined) return { value: 'Chargement…', sub: 'Intervals.icu' }
  if (!connection || !connection.configured) {
    return { value: 'Non connecté', sub: 'Ressenti noté et charge, si tu l’utilises', badge: { label: 'Facultatif', tone: 'off' } }
  }
  if (!connection.enabled) return { value: 'En pause', sub: 'Aucune synchronisation automatique', badge: { label: 'En pause', tone: 'off' } }
  return {
    value: connection.last_synced_at ? `Synchronisé ${relative(connection.last_synced_at)}` : 'Jamais synchronisé',
    sub: 'Ressenti noté et charge',
    badge: { label: 'Connecté', tone: 'ok' },
  }
}

export type DevicePermission = 'granted' | 'denied' | 'default' | 'unsupported'

export function notificationsTile(kinds: NotificationKindPreference[] | null | undefined, device: DevicePermission): TileState {
  const total = kinds?.length ?? 0
  const on = kinds?.filter(kind => kind.enabled).length ?? 0
  const value = kinds == null ? 'Chargement…' : `${on} sur ${total} activée${on > 1 ? 's' : ''}`
  if (device === 'denied') return { value, sub: 'Ce téléphone : bloquées dans ses réglages', badge: { label: 'À régler', tone: 'warn' } }
  if (device === 'default') return { value, sub: 'Ce téléphone : pas encore activées', badge: { label: 'À activer', tone: 'warn' } }
  if (device === 'unsupported') return { value, sub: 'Ce navigateur ne reçoit pas de notifications' }
  return { value, sub: 'Ce téléphone les reçoit' }
}

export function calendarTile(path: string | null | undefined): TileState {
  if (path === undefined) return { value: 'Chargement…', sub: 'Agenda du téléphone' }
  return path
    ? { value: 'Lien créé', sub: 'Tes courses arrivent dans ton agenda' }
    : { value: 'Pas encore', sub: 'Tes courses dans l’agenda du téléphone', badge: { label: 'Facultatif', tone: 'off' } }
}

export function locationTile(name: string | undefined): TileState {
  return name
    ? { value: name, sub: 'Météo, briefing et alertes' }
    : { value: 'Aucune ville', sub: 'La météo et les alertes en ont besoin', badge: { label: 'À régler', tone: 'warn' } }
}

export function mapsTile(layerLabel: string, markedTrails: boolean): TileState {
  return { value: layerLabel, sub: markedTrails ? 'Sentiers balisés affichés' : 'Sentiers balisés cachés' }
}

export const THEME_LABELS: Record<Theme, string> = { light: 'Clair', dark: 'Sombre', system: 'Automatique' }

export function appearanceTile(theme: Theme): TileState {
  return { value: THEME_LABELS[theme], sub: theme === 'system' ? 'Suit le réglage du téléphone' : 'Choisi pour cet appareil' }
}

export interface Alert {
  page: SettingsPage
  title: string
  text: string
  action: string
}

/** Ce qui demande une action, du plus gênant au moins gênant. */
export function alerts(states: Partial<Record<SettingsPage, TileState>>): Alert[] {
  const list: Alert[] = []
  if (states.coros?.badge?.label === 'En retard') {
    list.push({ page: 'coros', title: 'COROS ne s’est pas synchronisé depuis un moment', text: 'Tes dernières sorties et ta récupération peuvent manquer.', action: 'Voir' })
  }
  if (states.notifications?.badge?.tone === 'warn') {
    const blocked = states.notifications.badge.label === 'À régler'
    list.push({
      page: 'notifications',
      title: blocked ? 'Les notifications sont bloquées sur ce téléphone' : 'Les notifications ne sont pas activées sur ce téléphone',
      text: 'Le briefing du matin et les rappels n’arrivent pas ici.',
      action: 'Activer',
    })
  }
  if (states.location?.badge?.tone === 'warn') {
    list.push({ page: 'location', title: 'Aucune ville choisie', text: 'La météo, le briefing et les alertes en ont besoin.', action: 'Choisir' })
  }
  return list
}
