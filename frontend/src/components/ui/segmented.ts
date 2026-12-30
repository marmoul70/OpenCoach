/**
 * Sélecteur de vue (Semaine / Saison, Séances / Exercices, périodes, filtres du Journal) : le même partout.
 * Rail gris bordé, choix en blanc légèrement soulevé. Les choix d'un formulaire (plein cobalt) restent à part.
 */
export const SEGMENT_RAIL = 'rounded-[12px] bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]'

/**
 * Sélecteur sur toute la largeur (téléphone : « Meilleurs temps / Records / Prédits », « À venir / Passées »),
 * colonnes égales ; sur PC il reprend sa largeur naturelle si `fromSm`.
 */
export function segmentRailFill(count: number, fromSm = false): { className: string, style: { gridTemplateColumns: string } } {
  return {
    className: `grid w-full gap-1 ${fromSm ? 'sm:flex sm:w-auto' : ''} ${SEGMENT_RAIL}`,
    style: { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` },
  }
}

/** `fill` : choix d'un sélecteur sur toute la largeur, marges réduites pour tenir à 360 px. */
export function segmentClass(active: boolean, extra = '', fill = false): string {
  return [
    `min-h-10 rounded-[9px] ${fill ? 'px-2' : 'px-3.5'} text-[14px] transition-[background-color,color] duration-150`,
    active
      ? 'bg-[var(--oc-surface)] font-semibold text-[var(--oc-text)] shadow-[0_1px_3px_rgba(14,17,19,0.14)]'
      : 'font-medium text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]',
    extra,
  ].join(' ')
}
