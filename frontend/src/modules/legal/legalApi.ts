import type { LegalInfo } from './legalContent'

export interface TermsState {
  version: number
  accepted_version: number | null
  accepted_at: string | null
  accepted: boolean
}

async function detailOf(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json() as { detail?: unknown }
    return typeof payload.detail === 'string' ? payload.detail : fallback
  } catch {
    return fallback
  }
}

export async function fetchLegal(): Promise<LegalInfo> {
  const response = await fetch('/api/legal', { credentials: 'same-origin' })
  if (!response.ok) throw new Error('Textes illisibles pour le moment.')
  return response.json() as Promise<LegalInfo>
}

export async function fetchTerms(): Promise<TermsState> {
  const response = await fetch('/api/account/terms', { credentials: 'same-origin' })
  if (!response.ok) throw new Error('État des conditions illisible.')
  return response.json() as Promise<TermsState>
}

export async function acceptTerms(version: number): Promise<TermsState> {
  const response = await fetch('/api/account/terms', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version }),
  })
  if (!response.ok) throw new Error(await detailOf(response, 'Acceptation impossible pour le moment.'))
  return response.json() as Promise<TermsState>
}

export async function saveLegalSettings(input: { controller_name: string, contact_email: string }): Promise<LegalInfo> {
  const response = await fetch('/api/admin/legal', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await detailOf(response, 'Enregistrement impossible.'))
  return response.json() as Promise<LegalInfo>
}
