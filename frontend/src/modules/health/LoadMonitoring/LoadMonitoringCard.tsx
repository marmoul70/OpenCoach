/**
 * « Rythme de la charge » : charge des 7 derniers jours face à ton habitude
 * (ACWR = ATL / CTL, repère habituel de 0,8 à 1,3) et monotonie de la semaine.
 */

import { HowToRead } from '../guide/HowToRead'

import { MessageCircle } from 'lucide-react'
import { useEffect } from 'react'

import { NormBar, type NormTone } from '../../../components/charts/NormBar'
import { isOutOfRange, noteBox, OUT_TEXT } from '../../../components/ui/indicatorTone'
import { fetchLoadMonitoring, type LoadMonitoring } from './loadMonitoringApi'
import { useRemembered } from '../../../core/cache/remembered'

const SCALE = { min: 0.4, max: 2, low: 0.8, high: 1.3 }
const bandAt = (v: number) => ((v - SCALE.min) / (SCALE.max - SCALE.min)) * 100

const TONE: Record<LoadMonitoring['acwr_level'], NormTone> = {
  low: 'normal',
  ok: 'normal',
  high: 'warning',
  danger: 'critical',
  unknown: 'normal',
}

const LABEL: Record<LoadMonitoring['acwr_level'], string> = {
  low: 'Plus bas que d’habitude',
  ok: 'Au bon rythme',
  high: 'Hausse rapide',
  danger: 'Trop vite',
  unknown: '',
}

function decimal(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

export function LoadMonitoringCard() {
  const [data, setData] = useRemembered<LoadMonitoring | null>('load-monitoring', null)

  useEffect(() => {
    let active = true
    fetchLoadMonitoring()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  if (!data) return null
  const note = noteBox(isOutOfRange(TONE[data.acwr_level]) || data.monotony_high)

  return (
    <section aria-label="Rythme de la charge" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Rythme de la charge</h2>
        <HowToRead guide="load_ratio" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Ta charge des 7 derniers jours face à ton habitude des 6 dernières semaines. Entre 0,8 et 1,3, c’est ton rythme habituel : un repère, pas une garantie.
      </p>

      {data.acwr !== null && (
        <div className="mt-4">
          <p className="flex items-baseline justify-between gap-3">
            <span className={`text-[28px] font-bold tabular-nums ${isOutOfRange(TONE[data.acwr_level]) ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>{decimal(data.acwr)}</span>
            <span className={`text-[14px] font-semibold ${isOutOfRange(TONE[data.acwr_level]) ? OUT_TEXT : 'text-[var(--oc-text-secondary)]'}`}>{LABEL[data.acwr_level]}</span>
          </p>
          <div className="mt-2"><NormBar scale={SCALE} value={data.acwr} tone={TONE[data.acwr_level]} /></div>
          {/* Repères posés au bord de la plage habituelle, pas aux bouts de la barre. */}
          <p className="relative mt-1 h-5 text-[13px] tabular-nums text-[var(--oc-muted)]">
            <span className="absolute -translate-x-1/2" style={{ left: `${bandAt(SCALE.low)}%` }}>0,8</span>
            <span className="absolute -translate-x-1/2" style={{ left: `${bandAt(SCALE.high)}%` }}>1,3</span>
          </p>
        </div>
      )}

      <p className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[14px] text-[var(--oc-text)] ${note.box}`}>
        <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${note.icon}`} aria-hidden="true" />
        {data.message}
      </p>

      {data.monotony !== null && (
        <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">
          Monotonie de la semaine : <strong className={`tabular-nums ${data.monotony_high ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>{decimal(data.monotony)}</strong>
          {data.monotony_high ? ' — au-dessus de 2, tes jours se ressemblent trop.' : ' — tes jours durs et faciles alternent bien.'}
        </p>
      )}
    </section>
  )
}
