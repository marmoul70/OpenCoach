/**
 * « Ta forme jusqu'au jour J » : forme de fond (CTL) et fatigue (ATL) des six
 * dernières semaines, puis prévues jusqu'au matin de la course d'après les
 * séances du programme. L'écart des deux courbes est la fraîcheur.
 */

import { HowToRead } from '../guide/HowToRead'

import { Flag, MessageCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { smoothPath } from '../../../components/charts/paths'
import { fetchFormProjection, type FormProjection } from './formProjectionApi'
import { dayIndex, monthTicks, shortDate, signed, smoothed, valueRange } from './formProjectionMath'
import { OUT_TEXT, OUT_TILE } from '../../../components/ui/indicatorTone'
import { useRemembered } from '../../../core/cache/remembered'

const WIDTH = 600
const HEIGHT = 170
const PAD = 10

const FITNESS = 'var(--oc-chart-1)'
const FATIGUE = 'var(--oc-chart-2)'

function daysUntil(day: string): number {
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  return Math.round((new Date(`${day}T12:00:00`).getTime() - today.getTime()) / 86_400_000)
}

export function FormProjectionCard({ raceId }: { raceId?: string }) {
  const [data, setData] = useRemembered<FormProjection | null>(`form-projection:${raceId ?? ''}`, null)

  useEffect(() => {
    let active = true
    fetchFormProjection(raceId)
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [raceId, setData])

  if (!data || data.points.length < 2) return null
  return <FormProjectionView data={data} showRace={!raceId} />
}

export function FormProjectionView({ data, showRace }: { data: FormProjection, showRace: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const points = data.points
  const count = points.length
  const [low, high] = useMemo(() => valueRange(points), [points])
  const x = (index: number) => (index / (count - 1)) * WIDTH
  const y = (value: number) => PAD + (1 - (value - low) / (high - low)) * (HEIGHT - PAD * 2)
  // Trait plein jusqu'au dernier relevé, pointillés ensuite ; repère « Auj. » au jour même.
  const lastIndex = Math.max(0, dayIndex(points, data.start_day))
  const todayIndex = Math.max(lastIndex, dayIndex(points, data.today ?? data.start_day))

  const curves = useMemo(() => ({
    ctl: smoothed(points.map(point => point.ctl)),
    atl: smoothed(points.map(point => point.atl)),
  }), [points])

  function line(key: 'ctl' | 'atl', from: number, to: number) {
    return smoothPath(curves[key].slice(from, to + 1).map((value, offset) => [x(from + offset), y(value)] as const))
  }

  function pointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left) / box.width
    setHover(Math.max(0, Math.min(count - 1, Math.round(share * (count - 1)))))
  }

  const days = daysUntil(data.race_date)
  const hovered = hover === null ? null : points[hover]
  const hoverLeft = hover === null ? 0 : (x(hover) / WIDTH) * 100
  // Fraîcheur du jour J hors de la plage visée (fatigué, un peu juste ou trop reposé) : orange.
  const out = data.level !== 'good'
  const tone = out ? 'var(--oc-warning)' : 'var(--oc-accent)'

  return (
    <section aria-label="Ta forme jusqu'au jour J" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
        {showRace ? 'Ta forme jusqu’au jour J' : 'Ta forme le jour J'}
      </h2>
        <HowToRead guide="form_projection" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        {showRace ? `${data.race_name} · ${days > 0 ? `J-${days}` : 'aujourd’hui'} · ` : ''}
        Prévue d’après les séances du programme : une absence ou une séance manquée la change.
      </p>

      <div className={`mt-4 rounded-[14px] border-l-4 px-3 py-2.5 ${out ? 'bg-[var(--oc-warning-soft)]' : 'bg-[var(--oc-accent-soft)]'}`} style={{ borderLeftColor: tone }}>
        <p className="flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
          <MessageCircle className="h-4 w-4 shrink-0" style={{ color: tone }} aria-hidden="true" />
          {data.title}
        </p>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{data.text}</p>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
        <div className="rounded-[14px] bg-[var(--oc-surface-muted)] px-2.5 py-2 sm:px-3">
          <dt className="text-[13px] text-[var(--oc-muted)]">Forme de fond</dt>
          <dd className="whitespace-nowrap text-[15px] font-bold tabular-nums text-[var(--oc-text)] sm:text-[16px]">{Math.round(data.ctl_now)} → {Math.round(data.ctl_race)}</dd>
        </div>
        <div className="rounded-[14px] bg-[var(--oc-surface-muted)] px-2.5 py-2 sm:px-3">
          <dt className="text-[13px] text-[var(--oc-muted)]">Fatigue</dt>
          <dd className="whitespace-nowrap text-[15px] font-bold tabular-nums text-[var(--oc-text)] sm:text-[16px]">{Math.round(data.atl_now)} → {Math.round(data.atl_race)}</dd>
        </div>
        <div className={`rounded-[14px] px-2.5 py-2 sm:px-3 ${out ? OUT_TILE : 'border border-transparent bg-[var(--oc-surface-muted)]'}`}>
          <dt className="text-[13px] text-[var(--oc-muted)]">Fraîcheur{out && <span className="sr-only"> : hors de la plage visée</span>}</dt>
          <dd className={`whitespace-nowrap text-[15px] font-bold tabular-nums sm:text-[16px] ${out ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>{signed(data.tsb_now)} → {signed(data.tsb_race)}</dd>
        </div>
      </dl>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-text-secondary)]">
        <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full" style={{ background: FITNESS }} aria-hidden="true" />Forme de fond</li>
        <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full" style={{ background: FATIGUE }} aria-hidden="true" />Fatigue</li>
        <li className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-[var(--oc-muted)]" aria-hidden="true" />Prévu</li>
      </ul>

      <div className="relative mt-2 h-[170px]" onPointerMove={pointer} onPointerDown={pointer} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-full w-full" role="img"
          aria-label={`Forme de fond ${Math.round(data.ctl_now)} aujourd'hui, ${Math.round(data.ctl_race)} prévue le jour de la course ; fraîcheur prévue ${signed(data.tsb_race)}.`}>
          {data.absences.map(absence => {
            const from = dayIndex(points, absence.start)
            const to = dayIndex(points, absence.end)
            if (from < 0 || to < from) return null
            return <rect key={absence.start} x={x(from)} width={Math.max(2, x(to) - x(from))} y={0} height={HEIGHT} fill="var(--oc-neutral-mark)" opacity={0.16} />
          })}
          <line x1={x(todayIndex)} x2={x(todayIndex)} y1={0} y2={HEIGHT} stroke="var(--oc-border-strong)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          {data.other_races.map(race => {
            const index = dayIndex(points, race.date)
            if (index < 0 || index >= count) return null
            return <line key={race.date} x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke="var(--oc-text)" strokeOpacity={0.25} strokeDasharray="3 4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          })}
          {(['atl', 'ctl'] as const).map(key => (
            <g key={key} stroke={key === 'ctl' ? FITNESS : FATIGUE} fill="none" strokeLinecap="round">
              <path d={line(key, 0, lastIndex)} strokeWidth={2.25} vectorEffect="non-scaling-stroke" />
              <path d={line(key, lastIndex, count - 1)} strokeWidth={2.25} strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={0} y2={HEIGHT} stroke="var(--oc-text)" strokeOpacity={0.45} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        <Flag className="absolute -top-1 right-0 h-4 w-4 text-[var(--oc-text)]" aria-hidden="true" />
        {hovered && (
          <div
            className="pointer-events-none absolute top-1 z-10 min-w-[150px] rounded-[12px] bg-[var(--oc-nav-bg)] px-3 py-2 text-[13px] text-white shadow-[0_10px_28px_rgba(15,23,42,0.28)] ring-1 ring-white/10"
            style={hoverLeft > 55 ? { right: `${100 - hoverLeft}%`, marginRight: 8 } : { left: `${hoverLeft}%`, marginLeft: 8 }}
          >
            <p className="font-semibold">{shortDate(hovered.day)}{hovered.projected ? ' · prévu' : ''}</p>
            <p className="tabular-nums">Forme de fond {Math.round(hovered.ctl)}</p>
            <p className="tabular-nums">Fatigue {Math.round(hovered.atl)}</p>
            <p className="tabular-nums">Fraîcheur {signed(hovered.tsb)}</p>
          </div>
        )}
      </div>
      <div className="relative mt-1 h-5 text-[13px] text-[var(--oc-muted)]">
        <span className="absolute -translate-x-1/2" style={{ left: `${(x(todayIndex) / WIDTH) * 100}%` }}>Auj.</span>
        {monthTicks(points)
          .filter(tick => Math.abs(tick.index - todayIndex) > count * 0.09 && tick.index < count * 0.9)
          .map(tick => (
            <span key={tick.index} className="absolute -translate-x-1/2" style={{ left: `${(x(tick.index) / WIDTH) * 100}%` }}>{tick.label}</span>
          ))}
        <span className="absolute right-0">{shortDate(data.race_date)}</span>
      </div>
    </section>
  )
}
