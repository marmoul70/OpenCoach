import type { AthleteTraining } from '../../../core/profile'

export const DAYS = [
  { value: 0, label: 'L', name: 'Lundi' },
  { value: 1, label: 'M', name: 'Mardi' },
  { value: 2, label: 'M', name: 'Mercredi' },
  { value: 3, label: 'J', name: 'Jeudi' },
  { value: 4, label: 'V', name: 'Vendredi' },
  { value: 5, label: 'S', name: 'Samedi' },
  { value: 6, label: 'D', name: 'Dimanche' },
] as const

export const EXPERIENCE: Record<NonNullable<AthleteTraining['experience']>, string> = {
  beginner: 'Débutant',
  intermediate: 'Intermédiaire',
  advanced: 'Avancé',
  expert: 'Expert',
}
