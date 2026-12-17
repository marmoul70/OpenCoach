import { ChevronRight, Flag } from 'lucide-react'

import type { ActivityLinkedRace } from '../../../core/activities'
import { openRacePage } from '../../races/raceRoute'
import { CARD, CARD_TITLE } from './styles'


const STATUS: Record<string, string> = { completed: 'Terminée', abandoned: 'Abandon · DNF' }

/** Course à laquelle la sortie est associée : renvoie vers son bilan. */
export function LinkedRaceCard({ race }: { race: ActivityLinkedRace | null | undefined }) {
  if (!race) return null
  return (
    <section className={CARD} aria-label="Course associée">
      <h2 className={CARD_TITLE}>Ta course</h2>
      <button type="button" onClick={() => openRacePage(race.id)} className="mt-3 flex min-h-14 w-full items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3.5 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)]">
        <Flag className="h-[18px] w-[18px] shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{race.name}</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">{STATUS[race.status] ? `${STATUS[race.status]} · voir le bilan` : 'Voir la course'}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
      </button>
    </section>
  )
}
