/**
 * « Ta nuit » dans le panneau Sommeil de Forme : coucher et réveil, phases minute par minute
 * (éveil, paradoxal, léger, profond) en marches, totaux et siestes. Données COROS.
 */

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchSleepNight, type SleepNight } from './sleepNightApi'
import { STAGE_COLORS, STAGE_LABELS, STAGE_ORDER, isoDay, minutesText, nightTitle, share, shiftDay } from './sleepNight'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'

const OLDEST_DAYS = 30

function Hypnogram({ night }: { night: SleepNight }) {
  const { stages, minutes } = night.main
  const total = Math.max(minutes, 1)
  const row = 26
  return (
    <svg viewBox={`0 0 1000 ${row * 4}`} preserveAspectRatio="none" className="h-[104px] w-full" role="img" aria-label="Phases du sommeil au fil de la nuit">
      {STAGE_ORDER.map((stage, index) => (
        <line key={stage} x1="0" x2="1000" y1={index * row + row / 2} y2={index * row + row / 2} stroke="var(--oc-border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
      {stages.map((part, index) => {
        const level = STAGE_ORDER.indexOf(part.stage)
        return (
          <rect
            key={index}
            x={(part.start / total) * 1000}
            y={level * row + 3}
            width={Math.max((part.minutes / total) * 1000, 1.5)}
            height={row - 6}
            rx="3"
            fill={STAGE_COLORS[part.stage]}
          />
        )
      })}
    </svg>
  )
}

export function SleepNightCard() {
  const today = isoDay(new Date())
  const [day, setDay] = useState(today)
  const [night, setNight] = useRemembered<SleepNight | null | undefined>(`sleep-night:${day ?? ''}`, undefined)

  useEffect(() => {
    let active = true
    fetchSleepNight(day)
      .then(value => { if (active) setNight(value) })
      .catch(() => { if (active) setNight(null) })
    return () => { active = false }
  }, [day, setNight])

  const oldest = shiftDay(today, -OLDEST_DAYS)
  const asleep = night?.main.asleep_minutes ?? 0

  return (
    <section aria-label="Ta nuit" className="rounded-[14px] border border-[var(--oc-border)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold text-[var(--oc-text)] first-letter:uppercase">{nightTitle(day, today)}</h3>
        <div className="flex gap-1.5">
          <button type="button" aria-label="Nuit précédente" disabled={day <= oldest} onClick={() => setDay(shiftDay(day, -1))} className="flex size-9 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-text)] disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Nuit suivante" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))} className="flex size-9 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-text)] disabled:opacity-40">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {night === undefined && <LoadingLines className="mt-3" />}
      {night === null && <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">Pas de phases de sommeil pour cette nuit.</p>}
      {night && (
        <>
          <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
            Couché à <strong className="text-[var(--oc-text)]">{night.main.bedtime}</strong>, réveillé à <strong className="text-[var(--oc-text)]">{night.main.wake}</strong> · {minutesText(asleep)} de sommeil
          </p>
          <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2">
            <div className="flex h-[104px] flex-col justify-around text-[13px] text-[var(--oc-muted)]">
              {STAGE_ORDER.map(stage => <span key={stage}>{STAGE_LABELS[stage]}</span>)}
            </div>
            <Hypnogram night={night} />
          </div>
          <div className="mt-1 flex justify-between pl-[72px] text-[13px] tabular-nums text-[var(--oc-muted)]">
            <span>{night.main.bedtime}</span>
            <span>{night.main.wake}</span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
            {STAGE_ORDER.map(stage => (
              <div key={stage} className="rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2">
                <dt className="flex items-center gap-1.5 text-[13px] text-[var(--oc-muted)]">
                  <span className="size-2.5 rounded-full" style={{ background: STAGE_COLORS[stage] }} aria-hidden="true" />
                  {STAGE_LABELS[stage]}
                </dt>
                <dd className="text-[16px] font-bold tabular-nums text-[var(--oc-text)]">{minutesText(night.main.totals[stage])}</dd>
                {stage !== 'awake' && <dd className="text-[13px] text-[var(--oc-text-secondary)]">{share(night.main.totals[stage], asleep)}</dd>}
              </div>
            ))}
          </dl>
          {night.remark && (
            <p className="mt-3 rounded-[12px] bg-[var(--oc-warning-soft)] px-3 py-2 text-[14px] leading-snug text-[var(--oc-text)]">
              {night.remark}
            </p>
          )}
          {night.naps.length > 0 && (
            <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">
              Sieste{night.naps.length > 1 ? 's' : ''} : {night.naps.map(nap => `${nap.bedtime} – ${nap.wake} (${minutesText(nap.minutes)})`).join(', ')}
            </p>
          )}
        </>
      )}
    </section>
  )
}
