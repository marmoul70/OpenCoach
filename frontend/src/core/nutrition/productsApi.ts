/** Produits de ravitaillement de l'athlète (gels, compotes, poudre de boisson…). */

export type ProductKind = 'gel' | 'compote' | 'drink' | 'bar' | 'chew' | 'other'

export interface NutritionProduct {
  id: string
  kind: ProductKind
  kind_label: string
  name: string
  brand: string | null
  carbohydrates_g: number
  sodium_mg: number | null
  caffeine_mg: number | null
  serving_volume_ml: number | null
  /** Code-barres de l'emballage. */
  barcode?: string | null
  /** Portions par boîte ; pour une poudre, poids du sachet et d'une dose. */
  pack_servings?: number | null
  pack_weight_g?: number | null
  serving_weight_g?: number | null
  servings_per_pack?: number | null
  /** Portions restantes ; absent ou nul : jamais compté. */
  stock?: number | null
  active: boolean
}

export interface ProductInput {
  kind: ProductKind
  name: string
  brand: string | null
  carbohydrates_g: number
  sodium_mg: number | null
  caffeine_mg: number | null
  serving_volume_ml: number | null
  /** Code-barres de l'emballage. */
  barcode?: string | null
  /** Portions par boîte ; pour une poudre, poids du sachet et d'une dose. */
  pack_servings?: number | null
  pack_weight_g?: number | null
  serving_weight_g?: number | null
  active: boolean
}

async function json<T>(response: Response, message: string): Promise<T> {
  if (!response.ok) {
    let detail = message
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      // Réponse sans JSON : message par défaut.
    }
    throw new Error(detail)
  }
  return response.json() as Promise<T>
}

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function fetchProducts(): Promise<NutritionProduct[]> {
  return json(await fetch('/api/nutrition/products'), 'Produits indisponibles.')
}

export async function createProduct(input: ProductInput): Promise<NutritionProduct> {
  return json(
    await fetch('/api/nutrition/products', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(input) }),
    'Impossible d’ajouter ce produit.',
  )
}

export async function updateProduct(id: string, input: ProductInput): Promise<NutritionProduct> {
  return json(
    await fetch(`/api/nutrition/products/${id}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(input) }),
    'Impossible de modifier ce produit.',
  )
}

export async function deleteProduct(id: string): Promise<void> {
  const response = await fetch(`/api/nutrition/products/${id}`, { method: 'DELETE' })
  if (!response.ok) throw new Error('Impossible de supprimer ce produit.')
}

export async function correctStock(id: string, servings: number): Promise<NutritionProduct> {
  return json(
    await fetch(`/api/nutrition/products/${id}/stock`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ servings }) }),
    'Impossible de corriger le stock.',
  )
}

/** Réunit deux fiches du même produit ; les achats sont tous gardés. */
export async function mergeProducts(keepId: string, duplicateId: string): Promise<NutritionProduct> {
  return json(
    await fetch(`/api/nutrition/products/${keepId}/merge`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ duplicate_id: duplicateId }) }),
    'Impossible de réunir ces produits.',
  )
}

/** Fiche trouvée pour un code inconnu ; chaque valeur peut manquer. */
export interface ProductSuggestion {
  name: string
  brand: string | null
  carbohydrates_g: number | null
  sodium_mg: number | null
  serving_weight_g: number | null
  pack_weight_g: number | null
}

export interface BarcodeResult {
  barcode: string
  product: NutritionProduct | null
  suggestion: ProductSuggestion | null
}

export async function lookupBarcode(code: string): Promise<BarcodeResult> {
  return json(await fetch(`/api/nutrition/barcode/${encodeURIComponent(code)}`), 'Recherche impossible pour le moment.')
}
