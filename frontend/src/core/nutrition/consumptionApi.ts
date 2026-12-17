/** Ce que l'athlète a pris pendant une séance ou une sortie. */

export interface ConsumedProduct {
  product_id: string
  label: string
  servings: number
  carbohydrates_g: number
}

export interface Consumption {
  items: ConsumedProduct[]
  carbohydrates_g: number
  sodium_mg: number
  carbohydrates_per_hour: number | null
  target_per_hour: number | null
}

/** Séance du programme, ou sortie : la même prise si elles sont associées. */
export type FuelTarget = { sessionId: string } | { activityId: string }

function url(target: FuelTarget): string {
  const query = 'sessionId' in target
    ? new URLSearchParams({ session_id: target.sessionId })
    : new URLSearchParams({ activity_id: target.activityId })
  return `/api/nutrition/consumption?${query}`
}

async function read(response: Response, message: string): Promise<Consumption> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : message)
  }
  return response.json() as Promise<Consumption>
}

export async function fetchConsumption(target: FuelTarget): Promise<Consumption> {
  return read(await fetch(url(target)), 'Ravitaillement indisponible.')
}

export async function saveConsumption(target: FuelTarget, items: { product_id: string, servings: number }[]): Promise<Consumption> {
  return read(
    await fetch(url(target), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) }),
    'Impossible d’enregistrer ce que tu as pris.',
  )
}
