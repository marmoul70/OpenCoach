import type { Sizes } from './sizes'

export async function fetchSizes(): Promise<Sizes> {
  const response = await fetch('/api/equipment/sizes')
  if (!response.ok) throw new Error('Tailles indisponibles.')
  return response.json() as Promise<Sizes>
}

export async function saveSizes(sizes: Sizes): Promise<Sizes> {
  const response = await fetch('/api/equipment/sizes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sizes),
  })
  if (!response.ok) throw new Error('Les tailles n’ont pas pu être enregistrées.')
  return response.json() as Promise<Sizes>
}
