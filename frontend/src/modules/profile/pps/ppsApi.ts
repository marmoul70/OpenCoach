import type { Pps } from './ppsText'

async function read(response: Response): Promise<Pps> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Le PPS n’a pas pu être enregistré.')
  }
  return await response.json() as Pps
}

export async function fetchPps(): Promise<Pps | null> {
  const response = await fetch('/api/profile/pps')
  if (!response.ok) throw new Error('PPS indisponible.')
  return await response.json() as Pps | null
}

export async function savePps(payload: { number: string | null; issued_on: string; renewal: boolean }): Promise<Pps> {
  return read(await fetch('/api/profile/pps', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }))
}

export async function deletePps(): Promise<void> {
  const response = await fetch('/api/profile/pps', { method: 'DELETE' })
  if (!response.ok) throw new Error('Le PPS n’a pas pu être retiré.')
}

export const CERTIFICATE_URL = '/api/profile/pps/certificate'

export async function uploadCertificate(file: File): Promise<void> {
  const response = await fetch(`${CERTIFICATE_URL}?file_name=${encodeURIComponent(file.name)}`, { method: 'PUT', body: file })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Le certificat n’a pas pu être envoyé.')
  }
}

export async function deleteCertificate(): Promise<void> {
  const response = await fetch(CERTIFICATE_URL, { method: 'DELETE' })
  if (!response.ok) throw new Error('Le certificat n’a pas pu être retiré.')
}
