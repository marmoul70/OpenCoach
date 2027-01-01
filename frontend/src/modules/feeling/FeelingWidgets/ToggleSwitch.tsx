/** Interrupteur visuel (le bouton parent porte le clic et ``aria-pressed``). */
export function ToggleSwitch({ on, tone = 'accent' }: { on: boolean, tone?: 'accent' | 'warning' }) {
  const track = on
    ? tone === 'warning' ? 'border-[var(--oc-warning)]/30 bg-[var(--oc-warning)]' : 'border-[var(--oc-accent)] bg-[var(--oc-accent)]'
    : 'border-[var(--oc-border-strong)] bg-[var(--oc-surface-muted)]'
  return (
    <span aria-hidden="true" className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border transition-colors ${track}`}>
      <span
        className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[left] ${on ? 'left-[23px]' : 'left-[3px]'}`}
      />
    </span>
  )
}
