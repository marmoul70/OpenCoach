/**
 * Lignes du briefing à montrer sous « Le mot du coach » d'Aujourd'hui.
 *
 * Les mesures de la nuit et la récupération COROS sont déjà dans la carte
 * « Forme du jour », juste au-dessus : les répéter noyait le conseil. Une
 * nuit ancienne (« Récupération (nuit précédente) ») reste dite. Le jour de
 * repos est déjà annoncé par la carte de la séance du jour.
 */
const SHOWN_ABOVE = ['Récupération : ', 'Récupération COROS : ', 'Récupération de ta montre : ', 'Pas de séance prévue aujourd']

export function coachWordLines(lines: readonly string[]): string[] {
  return lines.filter(line => !SHOWN_ABOVE.some(prefix => line.startsWith(prefix)))
}
