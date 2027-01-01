/** Priorité du bloc en cours (le point faible travaillé) et bilan du dernier bloc. */

import { useEffect } from 'react'

import type { ApiResponse } from '../../../core/api/types'
import { useRemembered } from '../../../core/cache/remembered'

export type TrainingBlock = ApiResponse<'/api/coach/training-block'>
export type TrainingFocus = NonNullable<TrainingBlock['focus']>
export type BlockReview = NonNullable<TrainingBlock['review']>

export async function fetchTrainingBlock(): Promise<TrainingBlock> {
  const response = await fetch('/api/coach/training-block', { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Priorité du bloc indisponible.')
  return response.json()
}

/** undefined pendant le chargement, null si rien à montrer. */
export function useTrainingBlock(): TrainingBlock | null | undefined {
  const [block, setBlock] = useRemembered<TrainingBlock | null | undefined>('training-block', undefined)
  useEffect(() => {
    let alive = true
    fetchTrainingBlock()
      .then(value => { if (alive) setBlock(value.focus || value.review ? value : null) })
      .catch(() => { if (alive) setBlock(null) })
    return () => { alive = false }
  }, [setBlock])
  return block
}

function day(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('fr-FR', options).format(new Date(`${iso}T12:00:00`))
}

/** « 30 nov. – 27 déc. » */
export function blockDates(review: Pick<BlockReview, 'start' | 'end'>): string {
  return `${day(review.start, { day: 'numeric', month: 'short' })} – ${day(review.end, { day: 'numeric', month: 'short' })}`
}

export function focusTitle(focus: TrainingFocus): string {
  if (focus.label) return focus.label.charAt(0).toUpperCase() + focus.label.slice(1)
  return focus.key === 'balanced' ? 'Rien ne te freine nettement' : 'Pas encore assez de mesures'
}

export function focusText(focus: TrainingFocus): string {
  if (focus.label) return focus.reason ?? ''
  return focus.key === 'balanced'
    ? 'Tes mesures sont équilibrées pour cette course : le coach continue à tout travailler.'
    : 'Quelques sorties longues ou vallonnées avec ta montre, ou un test de terrain, et le coach te dira ce qui te limite.'
}

/** « Dès la semaine du 4 janvier », seulement si ce n'est pas encore pris en compte. */
export function focusStart(focus: TrainingFocus, today: string): string | null {
  if (!focus.label || focus.applies_from <= today) return null
  return `Pris en compte dès la semaine du ${day(focus.applies_from, { day: 'numeric', month: 'long' })}.`
}
