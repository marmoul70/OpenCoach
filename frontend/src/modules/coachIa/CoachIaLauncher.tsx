/**
 * CoachIA : entrée « CoachIA » au-dessus de « Rechercher » dans le menu du PC ;
 * sur téléphone, une icône dans l'en-tête, à côté de l'avatar
 * (`CoachIaHeaderButton`). Les deux ouvrent le panneau monté ici par
 * l'événement `OPEN_COACH_IA_EVENT` (plus de bouton flottant).
 * Rien n'est affiché si le serveur n'a pas été installé avec `--ia`.
 */

import { MessageCircle } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'

import { OPEN_COACH_IA_EVENT, openCoachIa, type CoachIaAsk } from './openCoachIa'
import { useCoachIaStatus } from './useCoachIaStatus'


const CoachIaPanel = lazy(() => import('./CoachIaPanel').then(module => ({ default: module.CoachIaPanel })))

/** Icône de l'en-tête du téléphone, à côté de l'avatar. */
export function CoachIaHeaderButton() {
  const status = useCoachIaStatus()
  if (!status?.installed) return null
  return (
    <button
      type="button"
      onClick={() => openCoachIa()}
      aria-label="Discuter avec CoachIA"
      aria-haspopup="dialog"
      className="flex size-10 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)] transition active:scale-[0.96]"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}

export function CoachIaLauncher() {
  const status = useCoachIaStatus()
  const [open, setOpen] = useState(false)
  // Le panneau reste monté après la première ouverture : la conversation en cours survit à sa fermeture.
  const [mounted, setMounted] = useState(false)

  // Question posée depuis une page (« Demander à CoachIA ») : numérotée pour être envoyée une seule fois.
  const [ask, setAsk] = useState<{ id: number, question: string } | null>(null)

  useEffect(() => {
    function show(event: Event) {
      const question = (event as CustomEvent<CoachIaAsk | null>).detail?.question
      if (question) setAsk(current => ({ id: (current?.id ?? 0) + 1, question }))
      setMounted(true)
      setOpen(true)
    }
    window.addEventListener(OPEN_COACH_IA_EVENT, show)
    return () => window.removeEventListener(OPEN_COACH_IA_EVENT, show)
  }, [])

  if (!status?.installed) return null

  return (
    <>
      {mounted && (
        <Suspense fallback={null}>
          <CoachIaPanel open={open} onClose={() => setOpen(false)} status={status} ask={ask} />
        </Suspense>
      )}
    </>
  )
}
