/** Pages publiques : /legal/privacy et /legal/terms, lisibles avec ou sans compte. */

export type LegalPageKind = 'privacy' | 'terms'

export const LEGAL_PATHS: Record<LegalPageKind, string> = {
  privacy: '/legal/privacy',
  terms: '/legal/terms',
}

export function legalPageFromPath(pathname: string): LegalPageKind | null {
  const clean = pathname.replace(/\/+$/, '')
  if (clean === LEGAL_PATHS.privacy) return 'privacy'
  if (clean === LEGAL_PATHS.terms) return 'terms'
  return null
}
