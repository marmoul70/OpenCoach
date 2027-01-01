/** Factures en lignes : une touche ouvre la facture en grand, avec « Télécharger » et « Supprimer ». */

import { ChevronRight, Download, ExternalLink, FileText, Image, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { deleteProof, proofFileUrl, type PurchaseProof } from '../../../core/equipment/purchaseApi'
import { openUrl } from '../../documents/fileTools'
import { proofDetail } from './proofText'

const ACTION = 'inline-flex h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold active:scale-[0.96]'

export function ProofRows({ proofs, named = false, onDeleted }: {
  proofs: PurchaseProof[]
  /** Nom de l'objet en titre (page Mes documents), sinon nom du fichier. */
  named?: boolean
  onDeleted: (id: string) => void
}) {
  const { toast } = useToast()
  const [shown, setShown] = useState<PurchaseProof | null>(null)
  const [confirming, setConfirming] = useState(false)

  async function remove(proof: PurchaseProof) {
    setConfirming(false)
    try {
      await deleteProof(proof.id)
      setShown(null)
      onDeleted(proof.id)
      toast({ type: 'success', title: 'Facture supprimée' })
    } catch (error) {
      toast({ type: 'error', title: 'Suppression impossible', message: error instanceof Error ? error.message : undefined })
    }
  }

  return (
    <>
      <ul className="divide-y divide-[var(--oc-border)]">
        {proofs.map(proof => {
          const title = named ? proof.label : proof.file_name
          const Icon = proof.content_type === 'application/pdf' ? FileText : Image
          return (
            <li key={proof.id}>
              <button
                type="button"
                aria-label={`Voir la facture : ${title}`}
                onClick={() => setShown(proof)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{title}</span>
                  <span className="block text-[13px] text-[var(--oc-muted)]">{proofDetail(proof)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>

      {shown && (
        <PagePanel eyebrow="Facture" title={shown.label} onClose={() => setShown(null)}>
          <div className="space-y-4">
            <p className="text-[14px] text-[var(--oc-text-secondary)]">{proofDetail(shown)}</p>
            {shown.content_type === 'application/pdf'
              ? (
                <button type="button" onClick={() => openUrl(proofFileUrl(shown.id))} className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left">
                  <FileText className="h-6 w-6 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--oc-text)]">{shown.file_name}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-accent)]">Ouvrir <ExternalLink className="h-4 w-4" aria-hidden="true" /></span>
                </button>
              )
              : <img src={proofFileUrl(shown.id)} alt={`Facture : ${shown.label}`} className="w-full rounded-[14px] border border-[var(--oc-border)]" />}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openUrl(`${proofFileUrl(shown.id)}?download=true`, true)} className={`${ACTION} text-[var(--oc-text)]`}>
                <Download className="h-4 w-4" aria-hidden="true" /> Télécharger
              </button>
              <button type="button" onClick={() => setConfirming(true)} className={`${ACTION} text-[var(--oc-danger)]`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Supprimer
              </button>
            </div>
          </div>
        </PagePanel>
      )}
      <ConfirmDialog
        open={confirming}
        title="Supprimer cette facture ?"
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => { if (shown) void remove(shown) }}
        onCancel={() => setConfirming(false)}
      >
        Le fichier sera effacé d’OpenCoach. L’objet et sa dépense restent.
      </ConfirmDialog>
    </>
  )
}
