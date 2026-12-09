const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

/** « Mardi 8 décembre » pour une date ISO. */
export function dayTitle(day: string): string {
  const label = DAY.format(new Date(`${day}T12:00:00`))
  return label.charAt(0).toUpperCase() + label.slice(1)
}
