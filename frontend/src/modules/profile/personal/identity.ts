/** Règles pures du profil perso : âge, anniversaire, libellés, photo. */

import type { AthleteIdentity } from '../../../core/profile'

export type Gender = NonNullable<AthleteIdentity['gender']>

export const GENDERS: { value: Gender, label: string }[] = [
  { value: 'female', label: 'Femme' },
  { value: 'male', label: 'Homme' },
  { value: 'other', label: 'Autre' },
  { value: 'unspecified', label: 'Non précisé' },
]

export function genderLabel(value: Gender | undefined): string {
  return GENDERS.find(item => item.value === value)?.label ?? 'Non précisé'
}

function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

export function ageOn(birthDate: string, today: Date): number | null {
  const birth = parseDay(birthDate)
  if (!birth) return null
  let age = today.getFullYear() - birth.getFullYear()
  const before = today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
  if (before) age -= 1
  return age >= 0 && age < 120 ? age : null
}

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

/** Jour de l'anniversaire une année donnée ; un 29 février se fête le 28 hors année bissextile (comme la notification). */
function birthdayIn(birth: Date, year: number): Date {
  if (birth.getMonth() === 1 && birth.getDate() === 29 && !isLeap(year)) return new Date(year, 1, 28)
  return new Date(year, birth.getMonth(), birth.getDate())
}

export interface NextBirthday {
  days: number
  date: Date
  age: number
}

/** Prochain anniversaire : 0 jour = c'est aujourd'hui. */
export function nextBirthday(birthDate: string, today: Date): NextBirthday | null {
  const birth = parseDay(birthDate)
  if (!birth) return null
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let next = birthdayIn(birth, day.getFullYear())
  if (next < day) next = birthdayIn(birth, day.getFullYear() + 1)
  const days = Math.round((next.getTime() - day.getTime()) / 86_400_000)
  return { days, date: next, age: next.getFullYear() - birth.getFullYear() }
}

export function formatDay(value: string | Date, withYear = true): string {
  const date = typeof value === 'string' ? parseDay(value) : value
  if (!date) return '—'
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) }).format(date)
}

export function memberSince(value: string | null | undefined): string | null {
  const date = value ? parseDay(value.slice(0, 10)) : null
  return date ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date) : null
}

export function initials(firstName: string, lastName: string): string {
  return `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase()
}

export function fullName(firstName: string, lastName: string): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || 'Ton profil'
}

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_MAX_BYTES = 2 * 1024 * 1024

export function readAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!AVATAR_TYPES.includes(file.type)) {
      reject(new Error('Format non pris en charge. Utilise une image JPG, PNG ou WebP.'))
      return
    }
    if (file.size > AVATAR_MAX_BYTES) {
      reject(new Error('L’image ne doit pas dépasser 2 Mo.'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Impossible de lire l’image.')))
    reader.onerror = () => reject(new Error('Impossible de lire l’image.'))
    reader.readAsDataURL(file)
  })
}
