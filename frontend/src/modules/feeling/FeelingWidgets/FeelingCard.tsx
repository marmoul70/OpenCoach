import type { LucideIcon } from 'lucide-react'

/**
 * Carte d'une question du check-in (Énergie, Bien-être) : icône et titre
 * discrets, la réponse et ses boutons dessous (``children``).
 */
export function FeelingCard({
  icon: Icon,
  iconClassName,
  title,
  saving,
  children,
}: {
  icon: LucideIcon
  // Couleurs de l'icône, reprises des boutons de notation.
  iconClassName: string
  title: string
  saving: boolean
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5"
    >
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${iconClassName}`} aria-hidden="true" />
        <h2 className="text-[13px] font-semibold text-[var(--oc-muted)]">{title}</h2>
        {saving && (
          <span
            aria-label="Enregistrement…"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--oc-accent)]/30 border-t-[var(--oc-accent)]"
          />
        )}
      </div>
      <div className="mt-1.5">{children}</div>
    </section>
  )
}
