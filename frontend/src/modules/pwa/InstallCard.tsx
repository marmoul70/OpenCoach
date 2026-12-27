/**
 * Panneau du profil : installer OpenCoach comme une application. Android
 * ouvre la vraie fenêtre d'installation ; sur iPhone, on explique le geste.
 * Rien une fois installé.
 */

import { Download, Share } from 'lucide-react'

import { useInstallPrompt } from './installPrompt'
import { needsIosInstall } from './installHint'

export function InstallCard() {
  const install = useInstallPrompt()
  const ios = needsIosInstall()
  if (!install && !ios) return null

  return (
    <section aria-label="Installer l’application" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-accent-soft)] p-4">
      <p className="text-[15px] font-semibold text-[var(--oc-text)]">OpenCoach en application</p>
      <p className="mt-1 text-[13px] text-[var(--oc-text-secondary)]">
        En plein écran, avec son icône et les notifications, comme une vraie appli.
      </p>
      {install ? (
        <button
          type="button"
          onClick={() => void install()}
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white"
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Installer l’application
        </button>
      ) : (
        <p className="mt-3 flex flex-wrap items-center gap-1 text-[13px] text-[var(--oc-text)]">
          Dans Safari, touche <Share className="h-4 w-4 text-[var(--oc-accent)]" aria-label="Partager" /> puis « Sur l’écran d’accueil ».
        </p>
      )}
    </section>
  )
}
