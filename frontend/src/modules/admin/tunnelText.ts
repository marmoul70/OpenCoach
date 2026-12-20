/** État du tunnel dit en une étiquette et une phrase. */

import type { TunnelState } from './tunnelApi'

export function tunnelHeadline(state: TunnelState): { label: string; tone: 'ok' | 'warning' | 'muted'; text: string } {
  if (!state.installed) {
    return { label: 'Pas installé', tone: 'muted', text: 'cloudflared n’est pas encore installé sur la VM.' }
  }
  if (state.connected) {
    return { label: 'Connecté', tone: 'ok', text: 'OpenCoach est joignable depuis internet par ton tunnel Cloudflare.' }
  }
  if (state.has_token) {
    return state.service === 'active' || state.service === 'activating'
      ? { label: 'Connexion…', tone: 'warning', text: 'Le tunnel démarre ou cherche à joindre Cloudflare.' }
      : { label: 'Coupé', tone: 'warning', text: 'Le tunnel est arrêté : touche « Relancer » pour le remettre.' }
  }
  return state.legacy_active
    ? { label: 'Géré à l’ancienne', tone: 'muted', text: 'Un tunnel installé avec sudo fonctionne déjà. Colle son jeton ici pour qu’OpenCoach le gère.' }
    : { label: 'Aucun tunnel', tone: 'muted', text: 'OpenCoach n’est joignable que sur ton réseau local.' }
}
