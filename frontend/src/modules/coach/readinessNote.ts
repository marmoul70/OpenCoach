/**
 * Mention affichée quand l'état de forme ne repose pas sur la nuit
 * du jour (montre pas encore synchronisée).
 */
export function staleReadinessNote(
  sourceDate: string,
  ageDays: number,
): string {
  if (ageDays === 1) {
    return (
      'Nuit pas encore synchronisée depuis la montre : '
      + 'mesures de la nuit précédente.'
    )
  }

  const formatted = new Date(
    `${sourceDate}T12:00:00`,
  ).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
  })

  return `Dernières mesures de récupération : ${formatted}.`
}
