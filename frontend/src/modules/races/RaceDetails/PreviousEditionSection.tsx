/**
 * Comparaison avec l'édition précédente de la même course (nom identique
 * sans l'année, distance proche). Rien n'est affiché sans édition.
 */

import { useEffect } from 'react'

import { History } from 'lucide-react'

import { fetchPreviousEdition, type PreviousEditionResponse } from '../raceEditionApi'
import { useRemembered } from '../../../core/cache/remembered'

export function PreviousEditionSection({ raceId }: { raceId: string }) {
  const [data, setData] = useRemembered<PreviousEditionResponse | null>(`race-previous:${raceId}`, null)

  useEffect(() => {
    let active = true
    fetchPreviousEdition(raceId)
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [raceId, setData])

  if (!data?.previous || data.lines.length === 0) return null

  return (
    <section aria-label="Édition précédente" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h3 className="text-[14px] font-semibold text-[var(--oc-text)]">Édition précédente</h3>
      </div>
      <ul className="mt-2 space-y-1 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
        {data.lines.map(line => <li key={line}>{line}</li>)}
      </ul>
    </section>
  )
}
