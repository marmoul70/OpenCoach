/** Lignes de l'onglet Courses : une course à venir avec son relief, une course passée avec son résultat. */

import { ChevronRight } from 'lucide-react'

import { RaceRelief } from '../RaceHero'
import { heroCount } from '../raceHeroText'
import type { Race } from '../types'
import { useRaceProfile } from '../useRaceProfile'
import { formatDateShort, formatNumber, formatStatus, resultText } from './utils'


const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })

function facts(race: Race): string {
  return [`${formatNumber(race.distanceKm)} km`, race.elevationGainM ? `${formatNumber(race.elevationGainM)} m D+` : null]
    .filter(Boolean)
    .join(' · ')
}

export function UpcomingRaceRow({ race, onOpen }: { race: Race, onOpen: () => void }) {
  const profile = useRaceProfile(race.id)
  const { prefix, value } = heroCount(race)
  const goal = race.priority === 'primary'
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full flex-col justify-between overflow-hidden rounded-[14px] border bg-[var(--oc-surface)] text-left transition hover:border-[var(--oc-accent)] ${goal ? 'border-[var(--oc-accent)]' : 'border-[var(--oc-border)]'}`}
    >
      <span className="flex w-full items-start justify-between gap-3 px-4 pb-3.5 pt-3.5">
        <span className="min-w-0">
          <span className="block text-[13px] text-[var(--oc-muted)]">
            {DAY_MONTH.format(new Date(`${race.date}T12:00:00`))}
            {goal && <span className="font-semibold text-[var(--oc-accent)]"> · Objectif principal</span>}
          </span>
          <span className="mt-0.5 block break-words text-[17px] font-bold leading-tight tracking-[-0.02em] text-[var(--oc-text)]">{race.name}</span>
          <span className="mt-1 block text-[14px] text-[var(--oc-muted)]">{facts(race)}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-[24px] font-extrabold tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">
          {prefix && <span className="mr-0.5 text-[14px] tracking-normal text-[var(--oc-muted)]">{prefix}</span>}
          {value}
        </span>
      </span>
      {profile && <RaceRelief values={profile} className="h-9" />}
    </button>
  )
}

export function PastRaceRow({ race, onOpen }: { race: Race, onOpen: () => void }) {
  // Course encore « prévue » mais déjà passée : il reste à noter son résultat.
  const waiting = race.status === 'planned'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-left transition hover:border-[var(--oc-border-strong)]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-[var(--oc-muted)]">{formatDateShort(race.date)} · {facts(race)}</span>
        <span className="mt-0.5 block break-words text-[16px] font-bold tracking-[-0.015em] text-[var(--oc-text)]">{race.name}</span>
      </span>
      <span className={`shrink-0 text-right text-[15px] font-bold tabular-nums ${waiting ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
        {waiting ? 'À compléter' : race.status === 'completed' ? resultText(race) : formatStatus(race.status)}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}
