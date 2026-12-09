/** Classement d'une sortie parmi tes passages au même endroit (montée, descente ou boucle). */

import { Trophy } from 'lucide-react'
import { useState } from 'react'

import type { PassageEffort, PassageRanking } from '../../../core/activities/passagesApi'
import type { ActivityRef } from '../activityRoute'
import { formatClock } from '../ActivityStreams/format'

import { CARD, CARD_TITLE } from './styles'

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

function rankLabel(ranking: PassageRanking): string {
  const total = `${ranking.count} passages`
  return ranking.rank === 1 ? `Meilleur temps sur ${total}` : `${ranking.rank}e temps sur ${total}`
}

function EffortRow({ effort, best, onOpen }: { effort: PassageEffort, best: number, onOpen: (ref: ActivityRef) => void }) {
  const gap = effort.duration_seconds - best
  const content = (
    <>
      <span className="min-w-0 flex-1 truncate">
        {DATE.format(new Date(`${effort.date}T12:00:00`))}
        {effort.current ? ' · cette sortie' : ''}
      </span>
      <span className="tabular-nums font-semibold">{formatClock(effort.duration_seconds)}</span>
      <span className="w-[56px] text-right tabular-nums text-[var(--oc-muted)]">{gap > 0 ? `+${formatClock(gap)}` : ''}</span>
    </>
  )
  const base = 'flex w-full items-center gap-3 rounded-[8px] px-2 py-1.5 text-left text-[13px]'
  if (effort.current) {
    return <div className={`${base} bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]`}>{content}</div>
  }
  return (
    <button
      type="button"
      onClick={() => onOpen({ provider: effort.provider, providerActivityId: effort.provider_activity_id })}
      className={`${base} text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]`}
    >
      {content}
    </button>
  )
}

/** Ligne de classement et liste dépliable des passages. */
export function PassagesSummary({ ranking, onOpen }: { ranking: PassageRanking, onOpen: (ref: ActivityRef) => void }) {
  const [open, setOpen] = useState(false)
  const best = Math.min(...ranking.efforts.map(effort => effort.duration_seconds))
  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]"
      >
        {ranking.rank === 1 && <Trophy className="h-3.5 w-3.5" aria-hidden="true" />}
        {rankLabel(ranking)}
        <span className="font-normal text-[var(--oc-muted)]">· {open ? 'masquer' : 'voir'}</span>
      </button>
      {open && (
        <div className="mt-1 space-y-0.5">
          {ranking.efforts.map(effort => (
            <EffortRow key={`${effort.activity_id}-${effort.current}`} effort={effort} best={best} onOpen={onOpen} />
          ))}
          {ranking.count > ranking.efforts.length && (
            <p className="px-2 pt-1 text-[13px] text-[var(--oc-muted)]">
              {ranking.efforts.findIndex(effort => effort.current) + 1 !== ranking.rank
                ? `Les ${ranking.efforts.length - 1} meilleurs temps, puis cette sortie.`
                : `Les ${ranking.efforts.length} meilleurs temps sur ${ranking.count}.`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** Même boucle (départ, arrivée, distance et tracé concordants). */
export function RoutePassagesCard({ route, onOpen }: { route: PassageRanking | null, onOpen: (ref: ActivityRef) => void }) {
  if (!route) return null
  return (
    <section className={CARD} aria-label="Même boucle">
      <h2 className={CARD_TITLE}>Même boucle</h2>
      <p className="mt-1 text-[13px] text-[var(--oc-muted)]">Tes sorties sur ce parcours, temps en mouvement.</p>
      <PassagesSummary ranking={route} onOpen={onOpen} />
    </section>
  )
}
