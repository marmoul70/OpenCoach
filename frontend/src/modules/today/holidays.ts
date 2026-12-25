/** Noël et le Nouvel An : jamais de séance, une sortie facile en option (mêmes jours que `planning/holidays.py`). */

const HOLIDAYS: Record<string, string> = { '12-25': 'Noël', '1-1': 'Nouvel An' }

export function holidayName(day: Date): string | null {
  return HOLIDAYS[`${day.getMonth() + 1}-${day.getDate()}`] ?? null
}

export const EASY_RUN_OFFER = 'Pas de séance aujourd’hui ; si tu en as envie, 40 à 50 min en endurance facile, rien de plus.'
