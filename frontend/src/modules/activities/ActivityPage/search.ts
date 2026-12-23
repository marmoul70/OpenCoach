/**
 * Recherche dans les sorties : nom, sport et date, sans tenir compte des accents
 * ni des majuscules. Chaque mot tapé doit se retrouver. Une date s'écrit comme on
 * veut : « 23/12 », « 23/12/2025 », « 2025-12-23 », « 23 décembre », « décembre 2025 »,
 * « lundi », « hier », « aujourd'hui ». Un nombre seul ne compte que comme mot entier
 * (« 23 » ne trouve pas « 2023 »).
 */

import type { ActivitySummary } from '../../../core/activities'

import { activityDate } from './period'
import { sportFamily, type SportFamily } from './sport'
import { formatSportType } from './utils'

const FAMILY_WORDS: Record<SportFamily, string> = {
  run: 'course running',
  trail: 'trail course',
  bike: 'velo cyclisme',
  swim: 'natation nage',
  strength: 'renforcement musculation',
  walk: 'marche randonnee',
  other: '',
}

export function normalize(text: string): string {
  return text
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
}

const pad = (value: number) => String(value).padStart(2, '0')

function sameDay(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

/** Toutes les façons d'écrire la date d'une sortie, séparées par des espaces. */
export function dateWords(date: Date, today = new Date()): string {
  const day = date.getDate()
  const month = date.getMonth() + 1
  const year = date.getFullYear()
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(date)
  const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(date)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  return [
    weekday, monthName, day, day === 1 ? '1er' : '', year,
    `${day}/${month}`, `${pad(day)}/${pad(month)}`,
    `${day}/${month}/${year}`, `${pad(day)}/${pad(month)}/${year}`,
    `${pad(month)}/${year}`, `${month}/${year}`,
    `${year}-${pad(month)}-${pad(day)}`, `${year}-${pad(month)}`,
    `${pad(day)}.${pad(month)}.${year}`, `${pad(day)}-${pad(month)}-${year}`,
    sameDay(date, today) ? 'aujourdhui' : '',
    sameDay(date, yesterday) ? 'hier' : '',
  ].filter(Boolean).join(' ')
}

/** Vrai si la sortie correspond à la recherche (vide = tout). */
export function matchesSearch(activity: ActivitySummary, query: string, today = new Date()): boolean {
  const tokens = normalize(query).split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const text = normalize([
    activity.name,
    formatSportType(activity.sport_type),
    FAMILY_WORDS[sportFamily(activity.sport_type)],
  ].join(' '))
  const dates = normalize(dateWords(activityDate(activity), today))
  const words = new Set(`${text} ${dates}`.split(/\s+/))
  return tokens.every(token => /^\d+$/.test(token)
    ? words.has(token)
    : text.includes(token) || dates.split(' ').some(word => word.startsWith(token)))
}
