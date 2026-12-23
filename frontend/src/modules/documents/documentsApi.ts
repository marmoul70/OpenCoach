export type DocumentKind = 'identity' | 'licence' | 'emergency'
export type FileSide = 'front' | 'back'

export interface DocumentFile {
  side: FileSide
  file_name: string
  content_type: string
  size_bytes: number
}

export interface AthleteDocument {
  kind: DocumentKind
  label: string
  fields: Record<string, string>
  expires_on: string | null
  status: 'valid' | 'soon' | 'expired' | 'unknown'
  files: DocumentFile[]
}

export interface Documents {
  identity: AthleteDocument | null
  licence: AthleteDocument | null
  emergency: AthleteDocument | null
  identity_types: Record<string, string>
}

async function detail(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => null) as { detail?: unknown } | null
  throw new Error(typeof body?.detail === 'string' ? body.detail : fallback)
}

export async function fetchDocuments(): Promise<Documents> {
  const response = await fetch('/api/documents')
  if (!response.ok) return detail(response, 'Documents indisponibles.')
  return await response.json() as Documents
}

export async function saveDocument(kind: DocumentKind, fields: Record<string, string>, expiresOn: string | null): Promise<AthleteDocument> {
  const response = await fetch(`/api/documents/${kind}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields, expires_on: expiresOn || null }),
  })
  if (!response.ok) return detail(response, 'Le document n’a pas pu être enregistré.')
  return await response.json() as AthleteDocument
}

export async function deleteDocument(kind: DocumentKind): Promise<void> {
  const response = await fetch(`/api/documents/${kind}`, { method: 'DELETE' })
  if (!response.ok) return detail(response, 'Le document n’a pas pu être retiré.')
}

export const fileUrl = (kind: DocumentKind, side: FileSide) => `/api/documents/${kind}/files/${side}`

export async function uploadDocumentFile(kind: DocumentKind, side: FileSide, file: File): Promise<void> {
  const response = await fetch(`${fileUrl(kind, side)}?file_name=${encodeURIComponent(file.name)}`, { method: 'PUT', body: file })
  if (!response.ok) return detail(response, 'Le fichier n’a pas pu être envoyé.')
}

export async function deleteDocumentFile(kind: DocumentKind, side: FileSide): Promise<void> {
  const response = await fetch(fileUrl(kind, side), { method: 'DELETE' })
  if (!response.ok) return detail(response, 'Le fichier n’a pas pu être retiré.')
}
