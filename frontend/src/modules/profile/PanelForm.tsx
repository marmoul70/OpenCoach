/** Formulaire du profil dans un panneau latéral : enregistrer, message, fermer. */

import { useState, type FormEvent, type ReactNode } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { CANCEL, SAVE } from '../races/formStyles'

export function PanelForm({ title, onClose, onSave, hint, eyebrow = 'Profil sportif', saved = 'Profil enregistré', saveLabel = 'Enregistrer', children }: {
  title: string
  onClose: () => void
  onSave: () => Promise<void>
  hint?: string
  eyebrow?: string
  saved?: string
  saveLabel?: string
  children: ReactNode
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave()
      toast({ type: 'success', title: saved })
      onClose()
    } catch (reason) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setSaving(false)
    }
  }
  return (
    <PagePanel eyebrow={eyebrow} title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={event => { void submit(event) }}>
        {hint && <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">{hint}</p>}
        {children}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" className={CANCEL} onClick={onClose}>Annuler</button>
          <button type="submit" className={SAVE} disabled={saving}>{saving ? 'Enregistrement…' : saveLabel}</button>
        </div>
      </form>
    </PagePanel>
  )
}
