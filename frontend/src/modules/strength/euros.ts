/** « 24,90 » ou « 24.9 » : montant en euros, vide = sans tarif. */
export function parseEuros(text: string): number | null | 'invalid' {
  const cleaned = text.replace(/\s|€/g, '').replace(',', '.')
  if (!cleaned) return null
  const value = Number(cleaned)
  return Number.isFinite(value) && value >= 0 && value < 100000 ? Math.round(value * 100) / 100 : 'invalid'
}
