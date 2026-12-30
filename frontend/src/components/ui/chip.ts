/**
 * Pastille de filtre (sport, catégorie, type de message…) : la même partout.
 * Choisie = cobalt pâle bordé de cobalt ; sinon blanche bordée de gris.
 * Les choix d'un formulaire (plein cobalt) et les sélecteurs de vue (rail gris) restent à part.
 */
export function chipClass(active: boolean, extra = ''): string {
  return [
    'oc-tap inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-semibold transition-colors duration-150',
    active
      ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
      : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text-secondary)] hover:border-[var(--oc-border-strong)] hover:text-[var(--oc-text)]',
    extra,
  ].join(' ')
}
