/** Sigles, titres courts et recherche de la bibliothèque. Règles pures. */

import type { LibraryFamily, LibrarySession } from './libraryApi'


const FAMILY_SHORT: Record<string, string> = {
  easy: 'EF',
  sv1: 'SV1',
  sv2: 'SV2',
  vo2max: 'VMA',
  uphill: 'D+',
  downhill: 'D−',
  long: 'SL',
  strength_legs: 'RJ',
  strength_body: 'RT',
  gym: 'MU',
  hiit: 'HI',
  mobility: 'SO',
  drills: 'GA',
  proprioception: 'PR',
  breathing: 'RE',
  tests: 'TE',
}

const FAMILY_TITLE: Record<string, string> = {
  easy: 'Endurance',
  sv1: 'Seuil 1',
  sv2: 'Seuil 2',
  vo2max: 'VMA',
  uphill: 'Côtes',
  downhill: 'Descentes',
  long: 'Sortie longue',
  strength_legs: 'Renfo jambes',
  strength_body: 'Renfo tronc',
  gym: 'Muscu',
  hiit: 'HIIT',
  mobility: 'Souplesse',
  drills: 'Gammes',
  proprioception: 'Proprio',
  breathing: 'Respiration',
  tests: 'Tests',
}

export function familyShort(family: LibraryFamily): string {
  return FAMILY_SHORT[family.key] ?? family.title.slice(0, 3).toUpperCase()
}

export function familyTitle(family: LibraryFamily): string {
  return FAMILY_TITLE[family.key] ?? family.title.split(' — ')[0]
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Séances dont le nom, l'exemple ou un exercice contient tous les mots cherchés (sans accents). */
export function searchLibrary(families: LibraryFamily[], query: string): { family: LibraryFamily, sessions: LibrarySession[] }[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return families
    .map(family => ({
      family,
      sessions: family.sessions.filter(session => {
        const text = plain([session.name, session.example, ...(session.exercises ?? []).map(item => item.label)].join(' '))
        return words.every(word => text.includes(word))
      }),
    }))
    .filter(result => result.sessions.length > 0)
}
