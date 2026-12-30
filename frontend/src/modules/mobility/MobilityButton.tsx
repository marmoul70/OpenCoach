/** « Faire cette séance », depuis la bibliothèque. */

import { Play } from 'lucide-react'
import { useState } from 'react'

import { MobilityPanel } from './MobilityPanel'
import { fetchMobility, type MobilityWeek } from './mobilityApi'
import { ErrorText } from '../../components/ui/ErrorText'

export function MobilityButton({ name }: { name: string }) {
  const [week, setWeek] = useState<MobilityWeek | null>(null)
  const [error, setError] = useState<string | null>(null)
  const routine = week?.routines.find(item => item.name === name)

  function open() {
    setError(null)
    fetchMobility()
      .then(setWeek)
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Chargement impossible.'))
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Faire cette séance : ${name}`}
        onClick={open}
        className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-surface-hover)] enabled:active:scale-[0.96]"
      >
        <Play className="h-4 w-4" aria-hidden="true" />Faire cette séance
      </button>
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
      {week && routine && (
        <MobilityPanel
          routines={week.routines}
          initial={routine.key}
          changeSeconds={week.change_seconds}
          onClose={() => setWeek(null)}
        />
      )}
    </>
  )
}
