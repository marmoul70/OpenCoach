import { formatLocalDate } from '../../training/trainingWeekCalendar'

/** Les sept jours (lundi → dimanche) de la semaine du jour donné. */
export function weekOf(day: string): string[] {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(date)
    next.setDate(date.getDate() + index)
    return formatLocalDate(next)
  })
}
