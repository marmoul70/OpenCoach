export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

const BASE = [
  'inline-flex min-h-11 items-center justify-center',
  'gap-2 rounded-[var(--oc-radius-control)] px-4',
  'text-sm font-semibold',
  'transition-colors duration-200',
  'focus-visible:outline-none',
  'focus-visible:ring-2',
  'focus-visible:ring-[var(--oc-accent)]/20',
  'disabled:pointer-events-none',
  'disabled:opacity-50',
].join(' ')

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--oc-accent-solid)] text-white hover:bg-[var(--oc-accent-hover)]',
  secondary: 'border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)] hover:bg-[var(--oc-surface-hover)]',
  ghost: 'bg-transparent text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]',
}

/** Classes du bouton, aussi pour un lien qui doit en avoir l'air. */
export function buttonClass(variant: ButtonVariant = 'primary', className?: string): string {
  return [BASE, VARIANTS[variant], className].filter(Boolean).join(' ')
}
