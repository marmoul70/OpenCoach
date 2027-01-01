/** Factures d'un objet du Matériel : les voir, en ajouter une (photo ou PDF). */

import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'
import { useToast } from '../../../components/ui/ToastProvider'
import { addProof, fetchProofs, type ProofKind, type PurchaseProof } from '../../../core/equipment/purchaseApi'
import { lightenPhoto } from '../../../core/files/lightenPhoto'
import { ProofRows } from './ProofRows'
import { PROOF_ACCEPT } from './proofText'

export function ItemProofs({ kind, refId }: { kind: ProofKind, refId: string }) {
  const { toast } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [proofs, setProofs] = useState<PurchaseProof[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    fetchProofs({ kind, refId })
      .then(list => { if (active) setProofs(list) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Factures indisponibles.') })
    return () => { active = false }
  }, [kind, refId])

  async function send(file: File) {
    setBusy(true)
    try {
      const saved = await addProof(kind, refId, await lightenPhoto(file))
      setProofs(list => [saved, ...(list ?? [])])
      toast({ type: 'success', title: 'Facture gardée', message: 'Elle est aussi dans Mes documents.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Envoi impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Factures" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="text-[14px] font-semibold text-[var(--oc-text)]">Factures et preuves d’achat</h3>
        <button
          type="button"
          aria-label="Ajouter une facture"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex h-10 shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--oc-accent)] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> {busy ? 'Envoi…' : 'Ajouter'}
        </button>
        <input
          ref={input} type="file" accept={PROOF_ACCEPT} className="hidden"
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void send(file) }}
        />
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      {!proofs && !error && <LoadingLines label="Chargement des factures" />}
      {proofs && proofs.length > 0 && <ProofRows proofs={proofs} onDeleted={id => setProofs(list => (list ?? []).filter(item => item.id !== id))} />}
    </section>
  )
}
