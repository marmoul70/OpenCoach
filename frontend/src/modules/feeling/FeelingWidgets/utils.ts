import {
  type BodySide,
  type PainArea,
  type PainLocation,
} from '../../../core/checkin'


export const PAIN_AREAS: Array<{
  value: PainArea
  label: string
}> = [
  { value: 'head', label: 'Tête' },
  { value: 'neck', label: 'Cou' },
  { value: 'shoulder', label: 'Épaule' },
  { value: 'back', label: 'Dos' },
  { value: 'lower_back', label: 'Bas du dos' },
  { value: 'hip', label: 'Hanche' },
  { value: 'groin', label: 'Aine' },
  { value: 'thigh', label: 'Cuisse' },
  { value: 'knee', label: 'Genou' },
  { value: 'calf', label: 'Mollet' },
  { value: 'shin', label: 'Tibia' },
  { value: 'ankle', label: 'Cheville' },
  { value: 'achilles', label: 'Tendon d’Achille' },
  { value: 'foot', label: 'Pied' },
  { value: 'other', label: 'Autre' },
]


export const BODY_SIDES: Array<{
  value: BodySide
  label: string
}> = [
  { value: 'left', label: 'Gauche' },
  { value: 'right', label: 'Droite' },
  { value: 'both', label: 'Des deux côtés' },
  { value: 'center', label: 'Centre' },
  {
    value: 'not_applicable',
    label: 'Non applicable',
  },
]


export function getErrorMessage(
  reason: unknown,
): string {
  return (
    reason instanceof Error
      ? reason.message
      : 'Impossible d’enregistrer cette information.'
  )
}


/** « Mollet droite, Genou » : zones de gêne en toutes lettres. */
export function painLabel(locations: PainLocation[]): string {
  return locations.map(location => {
    const area = PAIN_AREAS.find(item => item.value === location.area)?.label ?? 'Autre'
    const side = location.side === 'left' || location.side === 'right'
      ? ` ${BODY_SIDES.find(item => item.value === location.side)?.label.toLowerCase()}`
      : ''
    return `${area}${side}`
  }).join(', ')
}
