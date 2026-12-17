/** Produits de course : unités, stock affiché, conditionnement et doublons. */

import type { NutritionProduct, ProductInput, ProductKind } from '../../../core/nutrition/productsApi'

export const KINDS: { key: ProductKind, label: string }[] = [
  { key: 'gel', label: 'Gel' },
  { key: 'compote', label: 'Compote' },
  { key: 'drink', label: 'Poudre de boisson' },
  { key: 'bar', label: 'Barre' },
  { key: 'chew', label: 'Pâte de fruits / gommes' },
  { key: 'other', label: 'Autre' },
]

const UNITS: Record<ProductKind, string> = {
  gel: 'gel', compote: 'compote', drink: 'dose', bar: 'barre', chew: 'portion', other: 'portion',
}

/** À partir de ce reste, le stock passe en orange. */
const LOW_STOCK = 2

export function fullName(item: Pick<NutritionProduct, 'brand' | 'name'>): string {
  return [item.brand, item.name].filter(Boolean).join(' ')
}

export function formatNumber(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

/** « 1 compote », « 2,5 doses ». */
export function portions(kind: ProductKind, count: number): string {
  return `${formatNumber(count)} ${UNITS[kind]}${count >= 2 ? 's' : ''}`
}

export function unitPlural(kind: ProductKind): string {
  return `${UNITS[kind]}s`
}

/** Pas du compteur : une demi-dose de poudre, une portion entière sinon. */
export function servingStep(kind: ProductKind): number {
  return kind === 'drink' ? 0.5 : 1
}

export function stockLabel(item: NutritionProduct): { text: string, tone: 'ok' | 'low' | 'unknown' } {
  if (item.stock == null) return { text: 'Stock non compté', tone: 'unknown' }
  if (item.stock <= 0) return { text: 'Plus en stock', tone: 'low' }
  const weight = item.kind === 'drink' && item.serving_weight_g
    ? ` · ${formatWeight(item.stock * item.serving_weight_g)}`
    : ''
  return { text: `${portions(item.kind, item.stock)}${weight}`, tone: item.stock <= LOW_STOCK ? 'low' : 'ok' }
}

export function formatWeight(grams: number): string {
  return grams >= 1000 ? `${(grams / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg` : `${Math.round(grams)} g`
}

export function parseNumber(value: string): number | null {
  const parsed = Number(value.replace(/\s/g, '').replace(',', '.'))
  return value.trim() && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

export function numberText(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}

/** Conditionnement saisi : portions par boîte, ou poids pour une poudre. */
export interface PackDraft {
  count: string
  weight: string
  dose: string
}

export function packDraft(item?: Partial<NutritionProduct>): PackDraft {
  return { count: numberText(item?.pack_servings), weight: numberText(item?.pack_weight_g), dose: numberText(item?.serving_weight_g) }
}

export type PackFieldsInput = Pick<ProductInput, 'pack_servings' | 'pack_weight_g' | 'serving_weight_g'>

export function packInput(kind: ProductKind, draft: PackDraft): PackFieldsInput {
  const positive = (value: string) => parseNumber(value) || null
  return kind === 'drink'
    ? { pack_servings: null, pack_weight_g: positive(draft.weight), serving_weight_g: positive(draft.dose) }
    : { pack_servings: positive(draft.count), pack_weight_g: null, serving_weight_g: null }
}

/** Portions dans un emballage, ou `null` si on ne sait pas. */
export function packSize(kind: ProductKind, draft: PackDraft): number | null {
  const input = packInput(kind, draft)
  if (kind !== 'drink') return input.pack_servings ?? null
  return input.pack_weight_g && input.serving_weight_g
    ? Math.round(input.pack_weight_g / input.serving_weight_g * 10) / 10
    : null
}

export function productInput(item: NutritionProduct): ProductInput {
  return {
    kind: item.kind,
    name: item.name,
    brand: item.brand,
    carbohydrates_g: item.carbohydrates_g,
    sodium_mg: item.sodium_mg,
    caffeine_mg: item.caffeine_mg,
    serving_volume_ml: item.serving_volume_ml,
    barcode: item.barcode ?? null,
    pack_servings: item.pack_servings ?? null,
    pack_weight_g: item.pack_weight_g ?? null,
    serving_weight_g: item.serving_weight_g ?? null,
    active: item.active,
  }
}

/** Même règle que le serveur : type, marque et nom, sans accents ni espaces. */
function identity(item: NutritionProduct): string {
  const text = fullName(item).normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return `${item.kind}/${text}`
}

/** Fiches en double : celle à garder (en service) et celle à réunir. */
export function findDuplicate(items: NutritionProduct[]): { keep: NutritionProduct, duplicate: NutritionProduct } | null {
  const seen = new Map<string, NutritionProduct>()
  for (const item of [...items].sort((a, b) => Number(b.active) - Number(a.active))) {
    const keep = seen.get(identity(item))
    if (keep) return { keep, duplicate: item }
    seen.set(identity(item), item)
  }
  return null
}
