/** Durée d'un jour dans la colonne étroite de la semaine : « 45′ », « 1h20 », « 2h ». */
export function shortDayMinutes(minutes: number): string {
  const total = Math.round(minutes)
  if (total < 60) return `${total}′`
  const rest = total % 60
  return `${Math.floor(total / 60)}h${rest ? String(rest).padStart(2, '0') : ''}`
}
