import {
  CalendarDays,
  CircleX,
} from 'lucide-react'

import {
  type BodySide,
  type PainArea,
  type ReplanningAction,
  type ReplanningOption,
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


export const SIDES: Array<{
  value: BodySide
  label: string
}> = [
  { value: 'left', label: 'Gauche' },
  { value: 'right', label: 'Droite' },
  { value: 'both', label: 'Des deux côtés' },
  { value: 'center', label: 'Centre' },
  { value: 'not_applicable', label: 'Non applicable' },
]


export function getReplanningIcon(
  action: ReplanningAction,
) {
  if (action === 'cancel') {
    return (
      <CircleX className="h-4 w-4" />
    )
  }

  return (
    <CalendarDays className="h-4 w-4" />
  )
}


export function getReplanningActionLabel(
  action: ReplanningAction,
): string {
  if (action === 'cancel') {
    return 'Annuler définitivement'
  }

  if (
    action
    === 'move_adapted'
  ) {
    return 'Déplacer et adapter'
  }

  return 'Déplacer sans modifier'
}


export function getReplanningSuccessTitle(
  action: ReplanningAction,
): string {
  if (action === 'cancel') {
    return 'Séance annulée'
  }

  if (
    action
    === 'move_adapted'
  ) {
    return 'Séance déplacée et adaptée'
  }

  return 'Séance déplacée'
}


export function getRiskLabel(
  risk: ReplanningOption['risk'],
): string {
  if (risk === 'high') {
    return 'Charge élevée'
  }

  if (risk === 'moderate') {
    return 'À surveiller'
  }

  return 'Faible impact'
}


export function getRiskBadgeClass(
  risk: ReplanningOption['risk'],
): string {
  if (risk === 'high') {
    return (
      'border-rose-500/15 '
      + 'bg-rose-500/[0.07] '
      + 'text-rose-700 '
      + 'dark:border-rose-400/15 '
      + 'dark:bg-rose-400/[0.07] '
      + 'dark:text-rose-300'
    )
  }

  if (risk === 'moderate') {
    return (
      'border-amber-500/15 '
      + 'bg-amber-500/[0.07] '
      + 'text-amber-700 '
      + 'dark:border-amber-400/15 '
      + 'dark:bg-amber-400/[0.07] '
      + 'dark:text-amber-300'
    )
  }

  return (
    'border-emerald-500/15 '
    + 'bg-emerald-500/[0.07] '
    + 'text-emerald-700 '
    + 'dark:border-emerald-400/15 '
    + 'dark:bg-emerald-400/[0.07] '
    + 'dark:text-emerald-300'
  )
}


export function formatReplanningIntensity(
  intensity: string,
): string {
  const normalized =
    intensity
      .trim()
      .toLowerCase()

  if (
    normalized === 'hard'
    || normalized === 'very_hard'
  ) {
    return 'Intense'
  }

  if (
    normalized === 'easy'
  ) {
    return 'Facile'
  }

  return intensity
}


export function formatReschedulingDate(
  value: string,
  short = false,
): string {
  const parsed = new Date(
    `${value}T12:00:00`,
  )

  return new Intl.DateTimeFormat(
    'fr-FR',
    short
      ? {
          weekday: 'long',
          day: 'numeric',
        }
      : {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        },
  ).format(
    parsed,
  )
}


interface DetailsContext {
  illness: boolean
  unavailable: boolean
  comfort: number
}


export function getDetailsTitle({
  illness,
  unavailable,
  comfort,
}: DetailsContext): string {
  if (
    illness
    && unavailable
  ) {
    return 'Précisez votre situation'
  }

  if (illness) {
    return 'Quels symptômes avez-vous ?'
  }

  if (unavailable) {
    return 'Pourquoi êtes-vous indisponible ?'
  }

  if (comfort < 5) {
    return 'Précisez votre gêne'
  }

  return 'Précisions'
}


export function getDetailsHelp({
  illness,
  unavailable,
  comfort,
}: DetailsContext): string {
  if (illness) {
    return (
      'Ces informations aideront le coach '
      + 'à évaluer la séance prévue.'
    )
  }

  if (unavailable) {
    return (
      'Indiquez simplement la raison '
      + 'ou la contrainte du jour.'
    )
  }

  if (comfort < 5) {
    return (
      'Décrivez brièvement la douleur, '
      + 'son évolution ou ce qui la déclenche.'
    )
  }

  return ''
}


export function getDetailsPlaceholder({
  illness,
  unavailable,
  comfort,
}: DetailsContext): string {
  if (
    illness
    && unavailable
  ) {
    return (
      'Ex. fièvre depuis cette nuit, '
      + 'repos nécessaire aujourd’hui...'
    )
  }

  if (illness) {
    return (
      'Ex. mal de gorge, fatigue, '
      + 'fièvre légère depuis ce matin...'
    )
  }

  if (unavailable) {
    return (
      'Ex. déplacement professionnel, '
      + 'garde, journée impossible...'
    )
  }

  if (comfort < 5) {
    return (
      'Ex. gêne au genou depuis hier, '
      + 'surtout dans les descentes...'
    )
  }

  return ''
}


export function notifyUpdated() {
  window.dispatchEvent(
    new Event(
      'opencoach:daily-checkin-updated',
    ),
  )
}
