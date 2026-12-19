import {
  useCoachToday,
} from '../coach/useCoachToday'


export function formatWeekType(
  weekType: NonNullable<
    NonNullable<
      ReturnType<typeof useCoachToday>['coach']
    >['weeklyPlan']
  >['weekType'],
): string {
  if (weekType === 'loading') {
    return 'Travail'
  }

  if (weekType === 'recovery') {
    return 'Récupération'
  }

  if (weekType === 'taper') {
    return 'Affûtage'
  }

  if (weekType === 'return_to_training') {
    return 'Reprise'
  }

  return 'Suspendue'
}


export function formatTrainingPhase(
  phase: NonNullable<
    NonNullable<
      ReturnType<typeof useCoachToday>['coach']
    >['weeklyPlan']
  >['phase'],
): string {
  if (phase === 'foundation') {
    return 'Fondation'
  }

  if (phase === 'base') {
    return 'Base'
  }

  if (phase === 'build') {
    return 'Développement'
  }

  if (phase === 'specific') {
    return 'Spécifique'
  }

  if (phase === 'taper') {
    return 'Affûtage'
  }

  if (phase === 'recovery') {
    return 'Récupération'
  }

  return 'Reprise'
}


/** « 14 – 20 déc. » ou « 28 déc. – 3 janv. ». */
export function formatShortWeekRange(start: string, end: string): string {
  const from = new Date(`${start}T12:00:00`)
  const to = new Date(`${end}T12:00:00`)
  const full = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
  return from.getMonth() === to.getMonth()
    ? `${from.getDate()} – ${full.format(to)}`
    : `${full.format(from)} – ${full.format(to)}`
}

