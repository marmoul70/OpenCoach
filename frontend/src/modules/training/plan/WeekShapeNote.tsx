/**
 * « Comment j'ai construit ta semaine » : une bulle à côté des flèches de la semaine.
 * La note du coach (jours perdus, séances gardées) s'ouvre dans un panneau : ce n'est pas
 * une information à garder sous les yeux. Un point cobalt signale une note pas encore lue.
 */

import { MessageSquareText } from 'lucide-react'
import { useState } from 'react'

import { SidePanel } from '../../../components/ui/SidePanel'

const SEEN_KEY = 'opencoach.weekShape.seen'

function wasSeen(note: string): boolean {
  try { return localStorage.getItem(SEEN_KEY) === note } catch { return false }
}

export function WeekShapeNote({ note }: { note: string | null | undefined }) {
  const [open, setOpen] = useState(false)
  // La note arrive après le premier affichage : « lue » se recalcule pour la note reçue.
  const [openedNote, setOpenedNote] = useState<string | null>(null)
  if (!note) return null
  const seen = openedNote === note || wasSeen(note)

  function openNote() {
    setOpen(true)
    setOpenedNote(note ?? null)
    try { localStorage.setItem(SEEN_KEY, note ?? '') } catch { /* stockage indisponible */ }
  }

  return (
    <>
      <button
        type="button"
        onClick={openNote}
        aria-label="Comment j’ai construit ta semaine"
        title="Comment j’ai construit ta semaine"
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-accent)] transition-[border-color,scale] duration-150 hover:border-[var(--oc-border-strong)] active:scale-[0.96]"
      >
        <MessageSquareText className="h-[18px] w-[18px]" aria-hidden="true" />
        {!seen && (
          <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--oc-surface)] bg-[var(--oc-accent-solid)]" />
        )}
      </button>
      <SidePanel open={open} onClose={() => setOpen(false)} eyebrow="Le mot du coach" title="Comment j’ai construit ta semaine">
        <p className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[15px] leading-[1.55] text-[var(--oc-text)] lg:p-5">{note}</p>
      </SidePanel>
    </>
  )
}
