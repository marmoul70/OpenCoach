/**
 * Interrupteur marche / arrêt, le même dans toute l'app (Réglages, CoachIA…).
 * Bordure lisible même coupé, contour de focus du navigateur (jamais retiré).
 */
export function Switch({ checked, onChange, label, labelledBy, disabled = false, className = '' }: {
  checked: boolean
  onChange: (next: boolean) => void
  /** Nom lu quand aucun texte visible ne le porte (sinon `labelledBy`). */
  label?: string
  labelledBy?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`oc-tap relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full border transition-[background-color,border-color] duration-200 disabled:opacity-50 ${checked
        ? 'border-[var(--oc-accent-solid)] bg-[var(--oc-accent-solid)]'
        : 'border-[var(--oc-muted-soft)] bg-[var(--oc-surface-muted)]'} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-[18px] w-[18px] rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-[translate,background-color] duration-200 ${checked ? 'translate-x-[21px] bg-white' : 'translate-x-[3px] bg-[var(--oc-muted-soft)]'}`}
      />
    </button>
  )
}
