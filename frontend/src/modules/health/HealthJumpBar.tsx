/**
 * Raccourcis de la page Forme : la page est longue, une touche mène à la section.
 * Des liens qui font défiler la page, pas un menu qui se déplie.
 */
const HEALTH_JUMPS = [
  { id: 'forme-jour', label: 'Aujourd’hui' },
  { id: 'forme-tendances', label: 'Tendances' },
  { id: 'forme-temps', label: 'Tes temps' },
  { id: 'forme-charge', label: 'Charge' },
  { id: 'forme-progression', label: 'Progression' },
] as const

export function HealthJumpBar() {
  const jump = (id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
  }

  return (
    <nav aria-label="Sections de la page Forme" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" data-no-gesture>
      <ul className="flex gap-2">
        {HEALTH_JUMPS.map(item => (
          <li key={item.id} className="shrink-0">
            <button
              type="button"
              onClick={() => jump(item.id)}
              className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 py-2 text-[14px] font-semibold text-[var(--oc-text-secondary)] transition hover:text-[var(--oc-text)]"
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
