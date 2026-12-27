/** « Comment j'ai construit ta semaine » : la note du coach quand des jours manquent. */

import { MessageSquareText } from 'lucide-react'

export function WeekShapeNote({ note }: { note: string | null | undefined }) {
  if (!note) return null
  return (
    <section
      aria-label="Comment j’ai construit ta semaine"
      className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4"
    >
      <p className="flex items-center gap-2 text-[14px] font-bold text-[var(--oc-text)]">
        <MessageSquareText size={16} className="shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        Comment j’ai construit ta semaine
      </p>
      <p className="mt-1.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{note}</p>
    </section>
  )
}
