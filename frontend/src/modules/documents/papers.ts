/** Carte « Tes papiers » de Mes documents : où en est chaque papier, en une ligne (règles pures). */

import type { Pps } from '../profile/pps/ppsText'
import type { AthleteDocument } from './documentsApi'

export interface PaperLine {
  key: string
  label: string
  text: string
  /** À régler : expiré, bientôt expiré, ou PPS absent sans licence valable. */
  warn: boolean
}

function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

function dated(status: string, expires: string | null, filled: boolean): { text: string, warn: boolean } {
  if (!filled) return { text: 'À ajouter', warn: false }
  if (!expires) return { text: 'Renseignée', warn: false }
  if (status === 'expired') return { text: `Expirée depuis le ${shortDay(expires)}`, warn: true }
  if (status === 'soon') return { text: `Expire le ${shortDay(expires)}`, warn: true }
  return { text: `Jusqu’au ${shortDay(expires)}`, warn: false }
}

const filled = (document: AthleteDocument | null) => !!document && (Object.values(document.fields).some(value => value.trim()) || document.files.length > 0)

export function paperLines(pps: Pps | null, licence: AthleteDocument | null, identity: AthleteDocument | null, emergency: AthleteDocument | null): PaperLine[] {
  const licenceValid = filled(licence) && licence?.status !== 'expired'
  const ppsLine = pps
    ? pps.status === 'expired'
      ? { text: `Expiré depuis le ${shortDay(pps.expires_on)}`, warn: true }
      : pps.status === 'soon'
        ? { text: `Expire le ${shortDay(pps.expires_on)}`, warn: true }
        : { text: `Jusqu’au ${shortDay(pps.expires_on)}`, warn: false }
    // Sans PPS, une licence valable suffit pour courir.
    : { text: licenceValid ? 'Pas besoin avec ta licence' : 'À ajouter avant ta prochaine inscription', warn: !licenceValid }
  const licenceLine = filled(licence) ? dated(licence!.status, licence!.expires_on, true) : { text: 'Facultative', warn: false }
  const identityLine = dated(identity?.status ?? 'unknown', identity?.expires_on ?? null, filled(identity))
  const emergencyLine = filled(emergency) ? { text: 'Renseignée', warn: false } : { text: 'À ajouter', warn: false }
  return [
    { key: 'pps', label: 'PPS', ...ppsLine },
    { key: 'licence', label: 'Licence', ...licenceLine },
    { key: 'identity', label: 'Pièce d’identité', ...identityLine, text: identityLine.text.replace('Renseignée', 'Ajoutée') },
    { key: 'emergency', label: 'Personne à prévenir', ...emergencyLine },
  ]
}

export function papersHeadline(lines: PaperLine[]): string {
  const issues = lines.filter(line => line.warn).length
  if (issues === 0) return 'Tes papiers sont à jour'
  return issues > 1 ? `${issues} papiers à régler` : '1 papier à régler'
}
