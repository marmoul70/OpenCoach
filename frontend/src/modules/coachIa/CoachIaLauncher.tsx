/**
 * Bouton flottant de CoachIA, en bas à gauche de toutes les pages.
 * Rien n'est affiché si le serveur n'a pas été installé avec `--ia`.
 */

import { MessageCircle } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { useCoachIaStatus } from './useCoachIaStatus'


const CoachIaPanel = lazy(() => import('./CoachIaPanel').then(module => ({ default: module.CoachIaPanel })))

export function CoachIaLauncher() {
  const status = useCoachIaStatus()
  const [open, setOpen] = useState(false)
  // Le panneau reste monté après la première ouverture : la conversation en cours survit à sa fermeture.
  const [mounted, setMounted] = useState(false)

  if (!status?.installed) return null

  return (
    <>
      <button
        type="button"
        onClick={() => { setMounted(true); setOpen(true) }}
        aria-label="Discuter avec CoachIA"
        aria-haspopup="dialog"
        className={[
          'fixed z-40 flex h-[52px] items-center gap-2 rounded-full bg-[var(--oc-nav-bg)] px-4 text-[15px] font-semibold text-white',
          'shadow-[0_8px_24px_rgba(20,26,43,0.28)] ring-1 ring-white/10 transition hover:brightness-125 active:scale-95',
          'bottom-[calc(84px+env(safe-area-inset-bottom))] left-3',
          'lg:bottom-5 lg:left-[calc(var(--oc-sidebar-offset)+1.25rem)]',
          'print:hidden',
          open ? 'pointer-events-none opacity-0' : '',
        ].join(' ')}
      >
        <MessageCircle className="h-5 w-5 text-[#9db4ff]" aria-hidden="true" />
        <span className="hidden sm:inline">CoachIA</span>
      </button>
      {mounted && (
        <Suspense fallback={null}>
          <CoachIaPanel open={open} onClose={() => setOpen(false)} status={status} />
        </Suspense>
      )}
    </>
  )
}
