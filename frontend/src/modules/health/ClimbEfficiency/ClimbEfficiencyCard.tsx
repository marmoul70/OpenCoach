/**
 * « Ta montée » : à quelle vitesse tu prends du dénivelé selon la pente et ton cœur (modèle appris sur tes montées
 * de l'année), et si tu montes plus ou moins vite qu'avant à cœur égal. Rien sans assez de sorties vallonnées.
 */

import { MessageCircle } from 'lucide-react'
import { useEffect } from 'react'

import { noteBox } from '../../../components/ui/indicatorTone'
import { HowToRead } from '../guide/HowToRead'
import { fetchClimbEfficiency, type ClimbEfficiency } from './climbEfficiencyApi'
import { SkeletonCard } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'

const ZONES: { key: 'z2' | 'z3' | 'z4', label: string }[] = [
  { key: 'z2', label: 'Zone 2' },
  { key: 'z3', label: 'Zone 3' },
  { key: 'z4', label: 'Zone 4' },
]

export function ClimbEfficiencyCard() {
  const [data, setData] = useRemembered<ClimbEfficiency | null | undefined>('climb-efficiency', undefined)

  useEffect(() => {
    let active = true
    fetchClimbEfficiency()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={2} block="h-36" />
  if (!data?.available || !data.forecasts?.length) return null
  const grades = [...new Set(data.forecasts.map(item => item.grade_percent))]
  const cell = (grade: number, zone: string) => data.forecasts?.find(item => item.grade_percent === grade && item.zone === zone)
  const worse = data.trend === 'worse'

  return (
    <section aria-label="Ta montée" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ta montée</h2>
        <HowToRead guide="climb" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Les mètres de dénivelé que tu prends en une heure, selon la pente et ton cœur, appris sur {data.outings} sorties vallonnées de l’année.
      </p>

      {data.message && (
        <p className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[14px] text-[var(--oc-text)] ${noteBox(worse).box}`}>
          <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${noteBox(worse).icon}`} aria-hidden="true" />
          {data.message}
        </p>
      )}

      <table className="mt-4 w-full table-fixed border-separate border-spacing-1 text-center">
        <caption className="sr-only">Vitesse de montée prévue, en mètres par heure</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[22%] text-left text-[13px] font-medium text-[var(--oc-muted)]">Pente</th>
            {ZONES.map(zone => {
              const heart = data.forecasts?.find(item => item.zone === zone.key)?.heart_rate
              return (
                <th key={zone.key} scope="col" className="text-[13px] font-medium leading-4 text-[var(--oc-muted)]">
                  {zone.label}
                  {heart && <span className="block font-normal tabular-nums">{heart} bpm</span>}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {grades.map(grade => (
            <tr key={grade}>
              <th scope="row" className="text-left text-[14px] font-semibold text-[var(--oc-text)]">{grade} %</th>
              {ZONES.map(zone => {
                const value = cell(grade, zone.key)
                return (
                  <td key={zone.key} className="rounded-[10px] bg-[var(--oc-surface-muted)] px-1 py-2">
                    {value
                      ? <span className="text-[16px] font-bold tabular-nums text-[var(--oc-text)]">{value.vertical_m_per_hour}</span>
                      : <span className="text-[13px] text-[var(--oc-muted)]">–</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">En mètres par heure, cœur au haut de chaque zone. Un repère pour régler une côte ou le relief d’une course.</p>
    </section>
  )
}
