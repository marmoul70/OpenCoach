/**
 * Photos d'un document (recto, verso) visibles dans sa carte : aperçu touché = grand
 * format dans un panneau ; case vide = choisir une photo ou un PDF tout de suite.
 */

import { Download, FileText, ImagePlus, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { fileUrl, type DocumentFile, type DocumentKind, type FileSide } from './documentsApi'
import { SIDE_LABELS } from './documentText'
import { openUrl } from './fileTools'

const isImage = (file: DocumentFile) => file.content_type.startsWith('image/')
/** Change à chaque nouveau fichier : le navigateur ne garde pas l'ancienne photo. */
const source = (kind: DocumentKind, file: DocumentFile) => `${fileUrl(kind, file.side)}?v=${file.size_bytes}-${encodeURIComponent(file.file_name)}`

export function FileSlots({ kind, sides, files, busy, onPick }: {
  kind: DocumentKind
  sides: FileSide[]
  files: DocumentFile[]
  busy: boolean
  onPick: (side: FileSide) => void
}) {
  const [shown, setShown] = useState<DocumentFile | null>(null)
  if (!sides.length) return null
  const label = (side: FileSide) => (sides.length > 1 ? SIDE_LABELS[side] : 'Photo')

  return (
    <>
      <div className={`mt-3 grid gap-2 ${sides.length > 1 ? 'grid-cols-2' : 'grid-cols-1 max-w-[260px]'}`}>
        {sides.map(side => {
          const file = files.find(item => item.side === side)
          if (!file) {
            return (
              <button
                key={side}
                type="button"
                disabled={busy}
                onClick={() => onPick(side)}
                className="flex aspect-[1.586] flex-col items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[var(--oc-border-strong)] text-[13px] font-semibold text-[var(--oc-accent)] transition hover:bg-[var(--oc-surface-hover)] disabled:opacity-60"
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                Ajouter {label(side) === 'Photo' ? 'la' : 'le'} {label(side).toLowerCase()}
              </button>
            )
          }
          return (
            <button
              key={side}
              type="button"
              aria-label={`Voir le ${label(side).toLowerCase()}`}
              onClick={() => setShown(file)}
              className="relative flex aspect-[1.586] items-center justify-center overflow-hidden rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)]"
            >
              {isImage(file)
                ? <img src={source(kind, file)} alt="" className="h-full w-full object-cover" />
                : <FileText className="h-8 w-8 text-[var(--oc-accent)]" aria-hidden="true" />}
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[13px] font-semibold text-white">{label(side)}</span>
            </button>
          )
        })}
      </div>

      {shown && (
        <PagePanel eyebrow="Mes documents" title={label(shown.side)} onClose={() => setShown(null)}>
          <div className="space-y-4">
            {isImage(shown)
              ? <img src={source(kind, shown)} alt={label(shown.side)} className="w-full rounded-[12px] border border-[var(--oc-border)]" />
              : (
                <div className="flex items-center gap-3 rounded-[12px] border border-[var(--oc-border)] p-4">
                  <FileText className="h-6 w-6 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--oc-text)]">{shown.file_name}</span>
                  <button type="button" onClick={() => openUrl(fileUrl(kind, shown.side))} className="shrink-0 text-[14px] font-semibold text-[var(--oc-accent)]">Ouvrir</button>
                </div>
              )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => { const side = shown.side; setShown(null); onPick(side) }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Remplacer
              </button>
              <button
                type="button"
                onClick={() => openUrl(`${fileUrl(kind, shown.side)}?download=true`, true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)]"
              >
                <Download className="h-4 w-4" aria-hidden="true" /> Télécharger
              </button>
            </div>
          </div>
        </PagePanel>
      )}
    </>
  )
}
