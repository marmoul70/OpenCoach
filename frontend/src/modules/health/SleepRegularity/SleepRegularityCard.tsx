/**
 * « Tes horaires » dans le panneau Sommeil de Forme : coucher → lever des 14 dernières nuits,
 * heures habituelles en pointillé et une phrase du coach (régularité, décalage du week-end).
 */

import { useEffect } from 'react'

import { chartDomain, fetchSleepRegularity, hourLabel, median, wakeDay, type SleepRegularity } from './sleepRegularity'
import { OUT_TEXT, OUT_TILE } from '../../../components/ui/indicatorTone'
import { useRemembered } from '../../../core/cache/remembered'

const HEIGHT = 168
const COLUMN = 24

function Chart({ data }: { data: SleepRegularity }) {
  const { top, bottom, ticks } = chartDomain(data.nights)
  const span = Math.max(bottom - top, 60)
  const y = (minutes: number) => ((minutes - top) / span) * HEIGHT
  const width = data.nights.length * COLUMN
  const usualBed = median(data.nights.map(night => night.start))
  const usualWake = median(data.nights.map(night => night.end))
  return (
    <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
      <div className="relative w-9 text-[13px] text-[var(--oc-muted)]" style={{ height: HEIGHT }}>
        {ticks.map(tick => (
          <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap tabular-nums" style={{ top: y(tick) }}>{hourLabel(tick)}</span>
        ))}
      </div>
      <div className="min-w-0">
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" className="w-full" style={{ height: HEIGHT }} role="img" aria-label={`Coucher et lever des ${data.nights.length} dernières nuits`}>
          {ticks.map(tick => (
            <line key={tick} x1="0" x2={width} y1={y(tick)} y2={y(tick)} stroke="var(--oc-border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          {[usualBed, usualWake].map(value => (
            <line key={value} x1="0" x2={width} y1={y(value)} y2={y(value)} stroke="var(--oc-text-secondary)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          ))}
          {data.nights.map((night, index) => (
            <rect key={night.day} x={index * COLUMN + 6} y={y(night.start)} width={COLUMN - 12} height={Math.max(y(night.end) - y(night.start), 2)} rx="4" fill="var(--oc-accent)">
              <title>{`Nuit du ${night.day} : couché à ${night.bedtime}, levé à ${night.wake}`}</title>
            </rect>
          ))}
        </svg>
        <div className="mt-1 grid text-center text-[13px]" style={{ gridTemplateColumns: `repeat(${data.nights.length}, minmax(0, 1fr))` }}>
          {data.nights.map(night => {
            const { letter, weekend } = wakeDay(night.day)
            return <span key={night.day} className={weekend ? 'font-bold text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}>{letter}</span>
          })}
        </div>
      </div>
    </div>
  )
}

export function SleepRegularityCard() {
  const [data, setData] = useRemembered<SleepRegularity | null | undefined>('sleep-regularity', undefined)

  useEffect(() => {
    let active = true
    fetchSleepRegularity()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  if (!data) return null
  // Horaires irréguliers : hors de la plage (écart moyen de plus d'une heure).
  const irregular = data.level === 'irregular'
  return (
    <section aria-label="Tes horaires" className={`rounded-[14px] p-3.5 ${irregular ? OUT_TILE : 'border border-[var(--oc-border)]'}`}>
      <h3 className={`text-[15px] font-bold ${irregular ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>Tes horaires · {data.title.toLowerCase()}</h3>
      <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">{data.message}</p>
      <Chart data={data} />
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Une barre par nuit, du coucher au lever ; pointillés : tes heures habituelles.</p>
    </section>
  )
}
