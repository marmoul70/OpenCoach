/** Textes de la fiche montre (règles pures). */

export function longDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** « Garantie jusqu’au 1 octobre 2028 », « se termine dans 25 jours », « terminée ». */
export function warrantyText(until: string, today: Date = new Date()): { text: string, soon: boolean } {
  const end = new Date(`${until}T12:00:00`)
  const days = Math.round((end.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12).getTime()) / 86_400_000)
  if (days < 0) return { text: `Terminée depuis le ${longDate(until)}`, soon: false }
  if (days <= 60) return { text: `Se termine dans ${days} jour${days > 1 ? 's' : ''} (${longDate(until)})`, soon: true }
  return { text: `Jusqu’au ${longDate(until)}`, soon: false }
}

export function hoursText(hours: number): string {
  return hours >= 10 ? `${Math.round(hours)} h` : `${hours.toLocaleString('fr-FR')} h`
}
