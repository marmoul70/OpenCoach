/**
 * Alerte du coach sur une séance du jour : rien n'est changé d'office,
 * l'athlète l'inverse avec une plus facile, l'annule ou la garde.
 */

import { useState } from 'react'
import { createPortal } from 'react-dom'

import { SidePanel } from '../../components/ui/SidePanel'
import type { PlannedSession } from '../../core/checkin'

import { SessionChanger } from './SessionChanger'

export function SessionAlert({ session, reason }: {
  session: PlannedSession
  reason: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-4 rounded-[12px] bg-[var(--oc-warning-soft)] px-3.5 py-3">
      <p className="text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
        {reason} Garde ta séance si tu te sens bien.
      </p>
      <button type="button" onClick={() => setOpen(true)} className="mt-1 min-h-9 text-left text-[var(--oc-accent)] hover:underline">
        <span className="text-[14px] font-semibold">Pas en forme ? Inverser ou annuler</span>
      </button>
      {/* Hors de la carte, sinon le reste de la page passe par-dessus. */}
      {createPortal(<SidePanel open={open} eyebrow="Séance du jour" title="Pas en forme aujourd’hui" onClose={() => setOpen(false)}>
        <SessionChanger session={session} onChanged={async () => setOpen(false)} />
      </SidePanel>, document.body)}
    </div>
  )
}
