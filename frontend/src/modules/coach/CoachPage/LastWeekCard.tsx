/** « Bilan de la semaine dernière » (secours, anciens débriefs) : score, chiffres, ce qui a marché, ce qu'il faut corriger, la suite décidée par le coach. */

import { Check } from 'lucide-react'

import { RingGauge } from '../../../components/charts/RingGauge'
import type { CoachWeeklyDebrief } from '../types'
import { formatDebriefPeriod, formatNumber } from './utils'

const NEXT_WEEK: Record<string, string> = {
  recover: 'Le coach prévoit une semaine de récupération.',
  reduce: 'Le coach allège la semaine suivante.',
  increase: 'Le coach augmente un peu la semaine suivante.',
  maintain: 'Le coach maintient le programme.',
}

function hours(minutes: number): string {
  const total = Math.round(minutes)
  if (total < 60) return `${total} min`
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`
}

function Figure({ label, value, detail }: { label: string, value: string, detail?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
      <dd className="text-[20px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{value}</dd>
      {detail && <dd className="text-[13px] text-[var(--oc-muted)]">{detail}</dd>}
    </div>
  )
}

function Point({ text, ok }: { text: string, ok: boolean }) {
  return (
    <li className="flex gap-2 py-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
      <span aria-hidden="true" className={`mt-[3px] shrink-0 ${ok ? 'text-[var(--oc-accent)]' : 'font-bold text-[var(--oc-warning)]'}`}>
        {ok ? <Check className="h-[15px] w-[15px]" strokeWidth={2.6} /> : '!'}
      </span>
      {text}
    </li>
  )
}

export function LastWeekCard({ debrief }: { debrief: CoachWeeklyDebrief }) {
  const extra = debrief.supplementarySessions + debrief.compensatedSessions
  const score = Math.round(debrief.overallScore)
  return (
    <section aria-label="Bilan de la semaine dernière" className="min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Bilan de la semaine dernière</h2>
        <span className="text-[13px] text-[var(--oc-muted)]">{formatDebriefPeriod(debrief.weekStart, debrief.weekEnd)}</span>
      </div>
      <div className="mt-3 flex items-center gap-3.5">
        <RingGauge value={score / 100} size={72} stroke={8} sweep={360} label={`Score de la semaine : ${score} sur 100`}>
          <span className="text-[22px] font-extrabold tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">{score}</span>
        </RingGauge>
        <div className="min-w-0">
          <p className="text-[17px] font-bold leading-snug text-[var(--oc-text)]">{debrief.headline}</p>
          <p className="text-[14px] text-[var(--oc-muted)]">{NEXT_WEEK[debrief.adaptationDirection] ?? debrief.adaptationDirection}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Figure label="Séances" value={`${debrief.completedSessions} sur ${debrief.plannedSessions}`} detail={extra > 0 ? `+ ${extra} en plus` : undefined} />
        <Figure label="Durée" value={hours(debrief.actualDurationMinutes)} detail={`${hours(debrief.plannedDurationMinutes)} prévues`} />
        <Figure label="Charge" value={formatNumber(debrief.actualLoad)} detail={`${formatNumber(debrief.plannedLoad)} prévue`} />
        <Figure label="Régularité" value={`${Math.round(debrief.adherenceScore)}/100`} detail={debrief.compensatedSessions > 0 ? `${debrief.compensatedSessions} remplacée${debrief.compensatedSessions > 1 ? 's' : ''}` : undefined} />
      </dl>
      {(debrief.strengths.length > 0 || debrief.warnings.length > 0) && (
        <div className="mt-4 grid gap-3 border-t border-[var(--oc-border)] pt-3 md:grid-cols-2 md:gap-8">
          {debrief.strengths.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">Ce qui a marché</h3>
              <ul className="mt-1">{debrief.strengths.map((text, index) => <Point key={index} text={text} ok />)}</ul>
            </div>
          )}
          {debrief.warnings.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">À corriger</h3>
              <ul className="mt-1">{debrief.warnings.map((text, index) => <Point key={index} text={text} ok={false} />)}</ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
