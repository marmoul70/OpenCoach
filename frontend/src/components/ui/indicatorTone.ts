/**
 * Un indicateur hors de sa plage habituelle se voit en orange, partout (demande de
 * l'athlète, 2026-12-29) : même style que « Pourquoi cette décision ? » du coach.
 * Dans la plage : couleurs normales (cobalt pour les repères). Pas de rouge pour un
 * indicateur, qu'il soit « à surveiller » ou « en alerte ».
 */

export type IndicatorTone = 'normal' | 'warning' | 'critical'

/** Hors de la plage : « à surveiller » ou « en alerte ». */
export function isOutOfRange(tone: IndicatorTone | null | undefined): boolean {
  return tone === 'warning' || tone === 'critical'
}

/** Tuile hors de la plage : bordure et fond orange pâle. */
export const OUT_TILE = 'border border-[color-mix(in_srgb,var(--oc-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--oc-warning-soft)_55%,var(--oc-surface))]'

/** Valeur hors de la plage. */
export const OUT_TEXT = 'text-[var(--oc-warning)]'

/** Couleur d'un repère (point, trait, anneau) : cobalt dans la plage, orange en dehors. */
export function toneColor(tone: IndicatorTone | null | undefined): string {
  return isOutOfRange(tone) ? 'var(--oc-warning)' : 'var(--oc-accent)'
}

/** Mot lu par les lecteurs d'écran à côté d'une valeur hors de la plage. */
export function toneWord(tone: IndicatorTone | null | undefined): string | null {
  if (tone === 'critical') return 'en alerte'
  if (tone === 'warning') return 'à surveiller'
  return null
}

/** Encadré de message du coach : cobalt pâle d'habitude, orange pâle si la mesure sort de la plage. */
export function noteBox(out: boolean): { box: string, icon: string } {
  return out
    ? { box: 'bg-[var(--oc-warning-soft)]', icon: 'text-[var(--oc-warning)]' }
    : { box: 'bg-[var(--oc-accent-soft)]', icon: 'text-[var(--oc-accent)]' }
}
