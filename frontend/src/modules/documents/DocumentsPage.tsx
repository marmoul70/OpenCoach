/**
 * Mes documents : PPS, pièce d'identité, licence et personne à prévenir, pour
 * remplir une inscription sans chercher. Informations et fichiers chiffrés.
 */

import { Lock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { PageHeader } from '../../design-system/components/PageHeader'
import { PpsCard } from '../profile/pps/PpsCard'
import { PapersHero } from './PapersHero'

import { DocumentCard } from './DocumentCard'
import { InvoicesCard } from './InvoicesCard'
import { fetchDocuments, type Documents } from './documentsApi'
import { ErrorText } from '../../components/ui/ErrorText'
import { SkeletonBlocks, SkeletonCard } from '../../components/feedback/Skeletons'
import { useRemembered } from '../../core/cache/remembered'

export function DocumentsPage() {
  const [documents, setDocuments] = useRemembered<Documents | null>('documents', null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    fetchDocuments().then(setDocuments).catch(reason => setError(reason instanceof Error ? reason.message : 'Documents indisponibles.'))
  }, [setDocuments])
  useEffect(reload, [reload])

  return (
    <main className="oc-page-shell">
      <PageHeader eyebrow="Ton profil" title="Mes documents" description="Tout ce qu’une inscription demande, et les factures de ton matériel." />
      <p className="mb-4 flex items-start gap-2 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Chiffrés dans OpenCoach, visibles par toi seul, jamais envoyés ailleurs. Gardés dans les sauvegardes.
      </p>
      {error && <ErrorText boxed>{error}</ErrorText>}
      {!documents && !error && (
        <SkeletonBlocks label="Chargement de tes documents" className="lg:grid lg:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </SkeletonBlocks>
      )}
      {documents && <PapersHero documents={documents} />}
      {documents && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2 lg:gap-5">
          <div className="space-y-3 lg:space-y-5">
            <PpsCard />
            <DocumentCard kind="licence" document={documents.licence} identityTypes={documents.identity_types} onChange={reload} />
          </div>
          <div className="space-y-3 lg:space-y-5">
            <DocumentCard kind="identity" document={documents.identity} identityTypes={documents.identity_types} onChange={reload} />
            <DocumentCard kind="emergency" document={documents.emergency} identityTypes={documents.identity_types} onChange={reload} />
            <InvoicesCard />
          </div>
        </div>
      )}
    </main>
  )
}
