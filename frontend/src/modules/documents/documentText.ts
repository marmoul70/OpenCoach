/** Textes et champs des documents (règles pures). */

import type { AthleteDocument, DocumentKind, FileSide } from './documentsApi'

export interface FieldSpec {
  key: string
  label: string
  /** Affiché en grand avec « Copier ». */
  copy?: boolean
  type?: 'text' | 'tel' | 'select' | 'textarea'
  placeholder?: string
  maxLength: number
}

export const SPECS: Record<DocumentKind, { title: string, intro: string, fields: FieldSpec[], expires: boolean, sides: FileSide[] }> = {
  identity: {
    title: 'Pièce d’identité',
    intro: 'Demandée au retrait des dossards. Note son numéro et sa date de fin, ajoute une photo du recto et du verso.',
    expires: true,
    sides: ['front', 'back'],
    fields: [
      { key: 'doc_type', label: 'Type', type: 'select', maxLength: 30 },
      { key: 'number', label: 'Numéro', copy: true, maxLength: 40 },
      { key: 'last_name', label: 'Nom', maxLength: 80 },
      { key: 'first_names', label: 'Prénoms', maxLength: 120 },
    ],
  },
  licence: {
    title: 'Licence',
    intro: 'Une licence FFA (ou d’une autre fédération) remplace souvent le PPS. Note son numéro pour tes inscriptions.',
    expires: true,
    sides: ['front'],
    fields: [
      { key: 'federation', label: 'Fédération', placeholder: 'FFA, FFTri…', maxLength: 60 },
      { key: 'club', label: 'Club', maxLength: 120 },
      { key: 'number', label: 'Numéro de licence', copy: true, maxLength: 40 },
    ],
  },
  emergency: {
    title: 'Personne à prévenir',
    intro: 'Demandée à chaque inscription. Les informations de santé sont facultatives : elles aident les secours.',
    expires: false,
    sides: [],
    fields: [
      { key: 'name', label: 'Nom', maxLength: 120 },
      { key: 'relation', label: 'Lien', placeholder: 'Conjoint, parent, ami…', maxLength: 60 },
      { key: 'phone', label: 'Téléphone', type: 'tel', copy: true, maxLength: 30 },
      { key: 'second_name', label: 'Deuxième personne', maxLength: 120 },
      { key: 'second_phone', label: 'Son téléphone', type: 'tel', maxLength: 30 },
      { key: 'blood_type', label: 'Groupe sanguin', placeholder: 'A+, O−…', maxLength: 10 },
      { key: 'allergies', label: 'Allergies', type: 'textarea', maxLength: 300 },
      { key: 'treatment', label: 'Traitement en cours', type: 'textarea', maxLength: 300 },
    ],
  },
}

export const SIDE_LABELS: Record<FileSide, string> = { front: 'Recto', back: 'Verso' }

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day === 1 ? '1er' : day} ${MONTHS[month - 1]} ${year}`
}

/** « Valable jusqu'au 1er mai 2030 », « Expirée depuis le … ». */
export function validityText(document: AthleteDocument): string | null {
  if (!document.expires_on) return null
  const date = longDate(document.expires_on)
  if (document.status === 'expired') return `Expirée depuis le ${date}`
  return `Valable jusqu’au ${date}`
}

/** Numéro de téléphone pour un lien tel: (chiffres et +). */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}
