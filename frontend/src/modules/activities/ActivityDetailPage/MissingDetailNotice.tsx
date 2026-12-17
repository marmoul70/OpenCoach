/**
 * Détail absent d'une sortie : OpenCoach ne télécharge automatiquement
 * que les 3 derniers jours. Pour une sortie COROS, l'athlète peut le
 * récupérer à la demande (COROS limite le nombre de fichiers par jour).
 */

import { useEffect, useState } from 'react'

import { Download } from 'lucide-react'

import { requestActivityDetailImport } from '../../../core/activities'

interface Props {
  activityId: string
  provider: string
  onImported: () => void
  /** Course : demande le détail tout seul, une fois par ouverture de l'application. */
  auto?: boolean
}

const requested = new Set<string>()

export function MissingDetailNotice({ activityId, provider, onImported, auto = false }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function fetchDetail() {
    setBusy(true)
    setError(null)
    try {
      await requestActivityDetailImport(activityId)
      onImported()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Récupération impossible pour le moment.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!auto || provider !== 'coros' || requested.has(activityId)) return
    requested.add(activityId)
    void fetchDetail()
    // Une seule demande par sortie : le bouton reste là si elle échoue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId, provider, auto])

  return (
    <div className="space-y-2 rounded-[8px] border border-amber-500/20 bg-amber-500/[0.06] p-3 text-[13px] text-amber-700 dark:text-amber-300">
      <p>Courbes, zones et tours indisponibles : le détail de cette sortie n'a pas été importé.</p>
      {provider === 'coros' && (
        <>
          <p className="text-[var(--oc-text-secondary)]">
            Seules les sorties des 3 derniers jours sont récupérées automatiquement. Tu peux demander celle-ci à COROS :
            elle servira aussi à caler tes temps de passage en montée et en descente.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void fetchDetail()}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--oc-accent)] px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? 'Récupération…' : 'Récupérer le détail'}
          </button>
        </>
      )}
      {error && <p role="alert" className="text-[var(--oc-danger)]">{error}</p>}
    </div>
  )
}
