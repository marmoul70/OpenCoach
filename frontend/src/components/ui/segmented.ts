/**
 * Sélecteur de vue (Semaine / Saison, Séances / Exercices, périodes, filtres du Journal) : le même partout.
 * Rail gris bordé, choix en blanc légèrement soulevé. Les choix d'un formulaire (plein cobalt) restent à part.
 */
export const SEGMENT_RAIL = 'rounded-[12px] bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]'

export function segmentClass(active: boolean, extra = ''): string {
  return [
    'min-h-10 rounded-[9px] px-3.5 text-[14px] transition-[background-color,color] duration-150',
    active
      ? 'bg-[var(--oc-surface)] font-semibold text-[var(--oc-text)] shadow-[0_1px_3px_rgba(14,17,19,0.14)]'
      : 'font-medium text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]',
    extra,
  ].join(' ')
}
