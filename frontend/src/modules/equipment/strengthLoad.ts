/** Poids d'un haltère ou d'une kettlebell, résistance d'un élastique : le coach dit lequel prendre. */

export const BAND_LEVELS: Record<string, string> = { light: 'Légère', medium: 'Moyenne', strong: 'Forte', extra: 'Très forte' }

/** Champ à proposer pour cette catégorie du Matériel. */
export function loadField(category: string): 'kg' | 'band' | null {
  if (category === 'dumbbell' || category === 'kettlebell') return 'kg'
  if (category === 'strength_band') return 'band'
  return null
}

/** « 8 », « 12,5 » → kilos ; vide → null ; illisible → 'invalid'. */
export function parseKg(text: string): number | null | 'invalid' {
  const cleaned = text.replace(/\s|kg/gi, '').replace(',', '.')
  if (!cleaned) return null
  const value = Number(cleaned)
  return Number.isFinite(value) && value > 0 && value <= 200 ? value : 'invalid'
}

/** Texte court : « 8 kg », « Résistance forte », vide si inconnu. */
export function loadText(category: string, loadKg: number | null | undefined, bandLevel: string | null | undefined): string {
  const field = loadField(category)
  if (field === 'kg' && loadKg) return `${String(loadKg).replace('.', ',')} kg`
  if (field === 'band' && bandLevel && BAND_LEVELS[bandLevel]) return `Résistance ${BAND_LEVELS[bandLevel].toLowerCase()}`
  return ''
}

/** Champs envoyés au serveur pour cette catégorie (rien pour une autre catégorie). */
export function loadPayload(category: string, kgText: string, bandLevel: string): { load_kg?: number | null, band_level?: string | null } | 'invalid' {
  const field = loadField(category)
  if (field === 'kg') {
    const kg = parseKg(kgText)
    return kg === 'invalid' ? 'invalid' : { load_kg: kg, band_level: null }
  }
  if (field === 'band') return { load_kg: null, band_level: bandLevel || null }
  return {}
}
