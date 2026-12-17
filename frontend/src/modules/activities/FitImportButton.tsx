/**
 * Bouton d'import d'une sortie depuis un fichier FIT (export Strava,
 * Garmin…). Avec ``raceId``, la sortie est aussitôt associée à la course.
 */

import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'

import { useToast } from '../../components/ui/ToastProvider'
import { importFitActivity, type FitImportResult } from '../../core/activities/api'

export function FitImportButton({
  raceId,
  label = 'Importer un FIT',
  compact = false,
  onImported,
}: {
  raceId?: string
  label?: string
  /** Bouton rond, sans texte, sur téléphone. */
  compact?: boolean
  onImported: (result: FitImportResult) => void
}) {
  const { toast } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const result = await importFitActivity(file, raceId)
      toast({ type: result.created ? 'success' : 'info', title: result.name, message: result.message })
      onImported(result)
    } catch (reason) {
      toast({ type: 'error', title: 'Import impossible', message: reason instanceof Error ? reason.message : '' })
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".fit,application/vnd.ant.fit,application/octet-stream"
        aria-label="Fichier FIT"
        className="hidden"
        onChange={event => void handleFile(event.target.files?.[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        aria-label={compact ? label : undefined}
        className={[
          'inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[14px] font-semibold text-[var(--oc-accent)] transition-colors hover:bg-[var(--oc-surface-hover)] disabled:opacity-50',
          compact ? 'h-11 w-11 lg:h-10 lg:w-auto lg:px-4' : 'min-h-[40px] px-4',
        ].join(' ')}
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span className={compact ? 'hidden lg:inline' : undefined}>{busy ? 'Import…' : label}</span>
      </button>
    </>
  )
}
