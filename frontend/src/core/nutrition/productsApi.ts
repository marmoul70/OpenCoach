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
