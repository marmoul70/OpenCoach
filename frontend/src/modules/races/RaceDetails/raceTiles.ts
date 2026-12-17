/** Textes des tuiles du jour J et du temps estimé : règles pures, sans affichage. */

import type { RaceGear } from '../../../core/equipment/gearApi'
import type { RaceCourse } from '../raceCourseApi'
import type { RaceMeals } from '../raceMealsApi'
import { formatPlanDuration, type RacePlan } from '../racePlanApi'
import type { RaceWeatherResponse } from '../raceWeatherApi'


export interface TileText {
  label: string
  value: string
  hint: string
  /** Quelque chose à prévoir : texte en orange. */
  warn?: boolean
  /** Part faite (0 à 1), dessinée en anneau. */
  share?: number
}

function count(value: number, word: string): string {
  return `${value} ${word}${value > 1 ? 's' : ''}`
}

/** « 16:30 » → « 16 h 30 ». */
export function clock(value: string): string {
  const [hours, minutes] = value.split(':')
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`
}

export function passagesTile(course: RaceCourse | null): TileText {
  if (!course) return { label: 'Passages', value: 'À ajouter', hint: 'Importe le GPX du parcours' }
  const climbs = course.sections.filter(section => section.kind === 'climb').length
  const aids = course.waypoints.filter(waypoint => waypoint.kind === 'aid').length
  const hint = [climbs > 0 ? count(climbs, 'montée') : 'Parcours roulant', aids > 0 ? count(aids, 'ravito') : null]
  return { label: 'Passages', value: count(course.sections.length, 'tronçon'), hint: hint.filter(Boolean).join(', ') }
}

export function strategyTile(plan: RacePlan | null): TileText {
  return {
    label: 'Stratégie',
    value: plan ? 'Départ lent' : 'Indisponible',
    hint: plan?.first_hour_max_bpm
      ? `Sous ${plan.first_hour_max_bpm} bpm la 1re heure`
      : plan ? 'La 1re heure doit sembler facile' : 'Réessaie plus tard',
  }
}

const PRODUCT_WORDS: Record<string, string> = {
  gel: 'gel', chew: 'gomme', compote: 'compote', bar: 'barre', drink: 'dose', other: 'autre',
}

export function fuelTile(plan: RacePlan | null): TileText {
  const label = 'Ravitaillement'
  if (!plan) return { label, value: 'Indisponible', hint: 'Réessaie plus tard' }
  if (!plan.fuel) {
    return plan.recommended_time_minutes
      ? { label, value: 'Eau', hint: 'Effort court : elle suffit' }
      : { label, value: 'À préciser', hint: 'Ajoute un objectif de temps ou ta VMA' }
  }
  const { carbs_min_per_hour: low, carbs_max_per_hour: high, quantities } = plan.fuel
  const totals = new Map<string, number>()
  for (const item of quantities) {
    const word = PRODUCT_WORDS[item.kind] ?? 'autre'
    totals.set(word, (totals.get(word) ?? 0) + item.count)
  }
  return {
    label,
    value: low === high ? `${low} g / heure` : `${low} à ${high} g / h`,
    hint: totals.size > 0
      ? [...totals].map(([word, total]) => count(total, word)).join(', ')
      : 'Ajoute tes produits pour le détail',
  }
}

export function gearTile(gear: RaceGear | null): TileText {
  const label = 'Matériel'
  if (!gear) return { label, value: 'Indisponible', hint: 'Réessaie plus tard' }
  // « Utile » reste facultatif : il ne compte pas dans ce qui doit être prêt.
  const needed = gear.items.filter(item => item.level !== 'useful')
  if (needed.length === 0) return { label, value: 'Rien de spécial', hint: 'Ta tenue habituelle' }
  const missing = needed.filter(item => item.owned.length === 0)
  const ready = needed.length - missing.length
  const names = missing.slice(0, 2).map(item => item.label.toLowerCase()).join(', ')
  return {
    label,
    value: `${ready} sur ${needed.length} prêt${ready > 1 ? 's' : ''}`,
    hint: missing.length === 0
      ? 'Tu as tout l’essentiel'
      : names.charAt(0).toUpperCase() + names.slice(1) + (missing.length > 2 ? ` + ${missing.length - 2}` : ''),
    warn: missing.length > 0,
    share: ready / needed.length,
  }
}

function usualRain(share: number | null): string {
  if (share === null) return 'D’après les 5 dernières années'
  if (share < 0.15) return 'Pluie rare'
  if (share < 0.3) return 'Pluie 1 jour sur 5'
  if (share < 0.45) return 'Pluie 1 jour sur 3'
  if (share < 0.65) return 'Pluie 1 jour sur 2'
  return 'Pluie la plupart des jours'
}

export function weatherTile(data: RaceWeatherResponse | null): TileText {
  if (data?.status === 'ok' && data.weather) {
    const { temperature_min_c: low, temperature_max_c: high, precipitation_probability: rain } = data.weather
    return {
      label: 'Météo prévue',
      value: low != null && high != null ? `${Math.round(low)} à ${Math.round(high)} °C` : 'Voir le détail',
      hint: rain != null ? `Pluie : ${Math.round(rain)} % de risque` : 'Aux heures de ta course',
    }
  }
  if (data?.status === 'too_early' && data.climate) {
    return {
      label: 'Météo habituelle',
      value: `${data.climate.temperature_min_c} à ${data.climate.temperature_max_c} °C`,
      hint: usualRain(data.climate.rain_day_share),
    }
  }
  if (data?.status === 'too_early') return { label: 'Météo', value: `À J-${data.horizon_days}`, hint: 'Les prévisions arrivent alors' }
  if (data?.status === 'no_location') return { label: 'Météo', value: 'Lieu inconnu', hint: 'Précise le lieu de la course' }
  return { label: 'Météo', value: 'Indisponible', hint: 'Réessaie plus tard' }
}

export function mealTile(menu: RaceMeals | null): TileText {
  const label = 'Dernier repas'
  const meals = menu?.days.flatMap(day => day.meals) ?? []
  const index = meals.findIndex(meal => meal.last_meal)
  if (!menu || index < 0) return { label, value: 'Tes repas', hint: 'Le menu avant le départ' }
  const next = meals[index + 1]
  return {
    label,
    value: clock(meals[index].time),
    hint: menu.start_assumed
      ? 'Pour un départ supposé à 8 h'
      : next ? `Puis ${/fruit/i.test(next.title) ? 'un fruit' : next.title.toLowerCase()} à ${clock(next.time)}` : meals[index].title,
  }
}


/** Échelle du temps estimé : bornes arrondies au quart d'heure, positions de 0 à 1. */
export interface TimeScale {
  low: number
  high: number
  from: number
  to: number
  target: number | null
}

export function timeScale(minimum: number, maximum: number, target: number | null): TimeScale {
  const first = Math.min(minimum, target ?? minimum)
  const last = Math.max(maximum, target ?? maximum)
  const room = Math.max((last - first) * 0.2, 5)
  const step = last - first > 60 ? 15 : 5
  const low = Math.max(0, Math.floor((first - room) / step) * step)
  const high = Math.ceil((last + room) / step) * step
  const at = (value: number) => (value - low) / (high - low)
  return { low, high, from: at(minimum), to: at(maximum), target: target === null ? null : at(target) }
}

/** Une seule phrase : comment aborder ce temps. */
export function timeAdvice(plan: RacePlan, primary: boolean): string {
  const low = plan.estimated_time_min_minutes
  const high = plan.estimated_time_max_minutes
  if (low == null || high == null) return ''
  if (plan.verdict === 'ambitious') {
    return `Objectif ambitieux. Pars sur ${formatPlanDuration(high)} et garde ${formatPlanDuration(low)} pour un très bon jour.`
  }
  if (plan.verdict === 'comfortable') {
    return primary
      ? `Ton objectif te laisse de la marge : ${formatPlanDuration(high)} est à ta portée.`
      : 'Ton objectif te laisse de la marge : garde-la pour finir frais.'
  }
  if (plan.verdict === 'realistic') {
    return primary
      ? 'Objectif réaliste. Pars prudemment : il se joue dans le dernier tiers.'
      : 'Objectif réaliste. Le but reste de finir en contrôle.'
  }
  return plan.recommended_time_minutes
    ? `Vise environ ${formatPlanDuration(plan.recommended_time_minutes)}, et ajuste selon tes sensations.`
    : ''
}
