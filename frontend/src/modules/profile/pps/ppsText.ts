/** Textes de la carte PPS (règles pures). */

export interface Pps {
  number: string | null
  issued_on: string
  expires_on: string
  days_left: number
  status: 'valid' | 'soon' | 'expired'
  uncovered_races: { id: string; name: string; date: string }[]
  renew_url: string
  certificate: { file_name: string; content_type: string; size_bytes: number } | null
}

export function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export function ppsHeadline(pps: Pps): string {
  if (pps.status === 'expired') return `Expiré depuis le ${longDate(pps.expires_on)}`
  return `Valable jusqu’au ${longDate(pps.expires_on)}`
}

export function ppsCountdown(pps: Pps): string {
  if (pps.status === 'expired') return 'À renouveler'
  if (pps.days_left === 0) return 'Dernier jour'
  if (pps.days_left === 1) return 'Encore 1 jour'
  return `Encore ${pps.days_left} jours`
}

/** Part de l'année de validité qui reste, de 0 à 1. */
export function ppsRemaining(pps: Pps): number {
  const total = (new Date(`${pps.expires_on}T12:00:00`).getTime() - new Date(`${pps.issued_on}T12:00:00`).getTime()) / 86_400_000 + 1
  return Math.max(0, Math.min(1, (pps.days_left + 1) / total))
}

export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}
