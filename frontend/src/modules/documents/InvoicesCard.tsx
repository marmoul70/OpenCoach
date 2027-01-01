/** Factures du matériel dans Mes documents : les trois dernières, toutes dans un panneau. */

import { Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'

import { LoadingLines } from '../../components/feedback/Skeletons'
import { PagePanel } from '../../components/ui/DetailPanel'
import { ErrorText } from '../../components/ui/ErrorText'
import { fetchProofs, type PurchaseProof } from '../../core/equipment/purchaseApi'
import { ProofRows } from '../equipment/proofs/ProofRows'
import { openPath } from '../widgets/openPath'
import { DocCard } from './parts'
import { useRemembered } from '../../core/cache/remembered'

const SHOWN = 3

export function InvoicesCard() {
  const [proofs, setProofs] = useRemembered<PurchaseProof[] | null>('invoices', null)
  const [error, setError] = useState<string | null>(null)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let active = true
    fetchProofs()
      .then(list => { if (active) setProofs(list) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Factures indisponibles.') })
    return () => { active = false }
  }, [setProofs])

  const forget = (id: string) => setProofs(list => (list ?? []).filter(item => item.id !== id))

  return (
    <DocCard title="Factures de matériel" icon={Receipt} label="Factures de matériel">
      {error && <ErrorText className="mt-3">{error}</ErrorText>}
      {!proofs && !error && <div className="mt-3"><LoadingLines label="Chargement des factures" /></div>}
      {proofs?.length === 0 && (
        <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
          Garde ici tes factures et tickets, pour une garantie ou un échange. Ils s’ajoutent depuis chaque objet de ton matériel.
        </p>
      )}
      {proofs && proofs.length > 0 && <div className="mt-1"><ProofRows proofs={proofs.slice(0, SHOWN)} named onDeleted={forget} /></div>}
      <div className="mt-2 flex flex-wrap gap-x-5">
        {proofs && proofs.length > SHOWN && (
          <button type="button" onClick={() => setAll(true)} className="h-10 text-[14px] font-semibold text-[var(--oc-accent)]">Voir les {proofs.length} factures</button>
        )}
        <button type="button" onClick={() => openPath('/equipment')} className="h-10 text-[14px] font-semibold text-[var(--oc-accent)]">Ouvrir Matériel</button>
      </div>
      {all && proofs && (
        <PagePanel eyebrow="Mes documents" title="Factures de matériel" onClose={() => setAll(false)}>
          <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4"><ProofRows proofs={proofs} named onDeleted={forget} /></div>
        </PagePanel>
      )}
    </DocCard>
  )
}
