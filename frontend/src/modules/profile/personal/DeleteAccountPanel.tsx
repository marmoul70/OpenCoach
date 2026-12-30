/** Supprimer mon compte : ce qui part, code PIN, case à cocher. Rien ne se récupère ensuite. */

import { useState, type FormEvent } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { CANCEL } from '../../races/formStyles'

import { deleteMyAccount } from './accountDataApi'
import { PinInput } from './PersonalPanels'

const GONE = [
  'tes sorties, séances, courses, ressentis et mesures de forme ;',
  'ton matériel, tes produits, ton budget, tes parcours et tes rappels ;',
  'tes documents (pièce d’identité, licence, PPS) et leurs photos ;',
  'tes conversations avec CoachIA et les services reliés (COROS, Intervals.icu).',
]

export function DeleteAccountPanel({ onClose, onDeleted }: { onClose: () => void, onDeleted: () => void }) {
  const { toast } = useToast()
  const [pin, setPin] = useState('')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (pin.length !== 6) {
      toast({ type: 'error', title: 'Code PIN incomplet', message: 'Ton code PIN fait 6 chiffres.' })
      return
    }
    setBusy(true)
    try {
      await deleteMyAccount(pin)
      onDeleted()
    } catch (reason) {
      toast({ type: 'error', title: 'Compte non supprimé', message: reason instanceof Error ? reason.message : undefined })
      setBusy(false)
    }
  }
  return (
    <PagePanel eyebrow="Profil perso" title="Supprimer mon compte" onClose={onClose}>
      <form className="space-y-4" onSubmit={event => { void submit(event) }}>
        <p className="text-[15px] leading-[1.5] text-[var(--oc-text)]">Tout part, tout de suite, et ne se récupère pas :</p>
        <ul className="list-disc space-y-1 pl-5 text-[14px] leading-[1.5] text-[var(--oc-text)]">
          {GONE.map(line => <li key={line}>{line}</li>)}
        </ul>
        <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">
          Pense à télécharger tes données avant. Les sauvegardes du serveur gardent encore une copie quelques jours, puis elle
          disparaît d’elle-même. Les séances déjà envoyées à ta montre y restent : retire-les dans l’application COROS.
        </p>
        <PinInput label="Ton code PIN" value={pin} onChange={setPin} autoComplete="current-password" />
        <label className="flex items-start gap-3 text-[14px] leading-[1.45] text-[var(--oc-text)]">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#c2570c]" checked={sure} onChange={event => setSure(event.target.checked)} />
          Je comprends que mon compte et toutes mes données seront effacés définitivement.
        </label>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" className={CANCEL} onClick={onClose}>Annuler</button>
          <button
            type="submit"
            disabled={!sure || busy}
            className="inline-flex h-10 items-center rounded-full bg-[var(--oc-danger-solid)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-danger-solid-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Suppression…' : 'Supprimer définitivement'}
          </button>
        </div>
      </form>
    </PagePanel>
  )
}
