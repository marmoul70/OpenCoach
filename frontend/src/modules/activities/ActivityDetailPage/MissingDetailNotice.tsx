/**
 * Détail absent d'une sortie : OpenCoach ne télécharge automatiquement
 * que les 3 derniers jours. Pour une sortie COROS, l'athlète peut le
 * récupérer à la demande (COROS limite le nombre de fichiers par jour, et ne
 * fournit plus celui des sorties de plus de trois mois environ). Dans tous les
 * cas, le fichier exporté de la montre (FIT, GPX, TCX) peut compléter la sortie.
 */

import { useEffect, useRef, useState } from 'react'

import { Download, Upload } from 'lucide-react'

import { requestActivityDetailImport, uploadActivityDetailFile } from '../../../core/activities'
import { ErrorText } from '../../../components/ui/ErrorText'

interface Props {
  activityId: string
  provider: string
  onImported: () => void
  /** Course : demande le détail tout seul, une fois par ouverture de l'application. */
  auto?: boolean
}

const requested = new Set<string>()

export function MissingDetailNotice({ activityId, provider, onImported, auto = false }: Props) {
  const [busy, setBusy] = useState<null | 'fetch' | 'upload'>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const coros = provider === 'coros'

  async function run(kind: 'fetch' | 'upload', action: () => Promise<void>, fallback: string) {
    setBusy(kind)
    setError(null)
    try {
      await action()
      onImported()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : fallback)
    } finally {
      setBusy(null)
    }
  }

  const fetchDetail = () => run('fetch', () => requestActivityDetailImport(activityId), 'Récupération impossible pour le moment.')

  function upload(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = ''
    if (file) void run('upload', () => uploadActivityDetailFile(activityId, file), 'Import impossible pour le moment.')
  }

  useEffect(() => {
    if (!auto || !coros || requested.has(activityId)) return
    requested.add(activityId)
    void fetchDetail()
    // Une seule demande par sortie : le bouton reste là si elle échoue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId, coros, auto])

  return (
    <div className="space-y-2 rounded-[14px] border border-[var(--oc-warning)]/30 bg-[var(--oc-warning-soft)] p-4 lg:p-5 text-[13px] text-[var(--oc-warning)]">
      <p>Courbes, zones et tours indisponibles : le détail de cette sortie n'a pas été importé.</p>
      <p className="text-[var(--oc-text-secondary)]">
        {coros
          ? 'Seules les sorties des 3 derniers jours sont récupérées automatiquement. Tu peux demander celle-ci à COROS ; '
            + 'au-delà de trois mois environ, COROS ne la fournit plus : exporte le fichier FIT de la sortie depuis l’application COROS, puis importe-le ici. '
            + 'Il servira aussi à caler tes temps de passage en montée et en descente.'
          : 'Importe le fichier de la sortie exporté de ta montre (FIT, GPX ou TCX) : il complète cette sortie sans en créer une autre.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {coros && (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void fetchDetail()}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-3.5 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === 'fetch' ? 'Récupération…' : 'Récupérer le détail'}
          </button>
        )}
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => fileInput.current?.click()}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[13px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {busy === 'upload' ? 'Import…' : 'Importer le fichier'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".fit,.gpx,.tcx,.gz,application/octet-stream"
          className="hidden"
          aria-label="Fichier de la sortie"
          onChange={event => upload(event.target.files?.[0])}
        />
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
