/** Salutation du titre d'Aujourd'hui selon l'heure : bonjour le matin, bon après-midi, bonsoir le soir et la nuit. */
export function greetingFor(now: Date): string {
  const hour = now.getHours()
  if (hour >= 5 && hour < 12) return 'Bonjour'
  if (hour >= 12 && hour < 18) return 'Bon après-midi'
  return 'Bonsoir'
}

export function greetingTitle(now: Date, firstName?: string | null): string {
  const greeting = greetingFor(now)
  return firstName ? `${greeting} ${firstName}` : greeting
}
