/**
 * Séance « en plus » : hors programme du coach. Même règle que le serveur
 * (`training/extra_session.py`) : séance ajoutée (`supplementary`), ou créée par
 * l'application avec une marque (renfo guidé, renfo en option, renfo ajouté au Plan, test).
 */

const EXTRA_MARKERS = ['strength_log_id', 'optional_strength', 'generated_strength', 'field_test']

export function isOffProgramme(session: { type: string, prescription?: Record<string, unknown> | null }): boolean {
  if (session.type === 'supplementary') return true
  const prescription = session.prescription
  return !!prescription && EXTRA_MARKERS.some(marker => !!prescription[marker])
}
