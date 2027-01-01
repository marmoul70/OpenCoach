/** Retour en tête d'une page de détail : le même partout (flèche, nom de la page d'origine, 44 px). */

import { ArrowLeft } from 'lucide-react'

export function BackLink({ children, onClick, className = '' }: { children: string, onClick: () => void, className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-ml-2 inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-2 text-[15px] font-semibold text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-muted)] ${className}`}
    >
      <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
      {children}
    </button>
  )
}
