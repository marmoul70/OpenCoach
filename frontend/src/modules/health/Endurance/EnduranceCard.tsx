/**
 * « Endurance en sortie longue » : de combien la FC monte à effort égal en
 * deuxième moitié, sortie après sortie. Plus c'est bas, mieux on tient.
 */

import { HowToRead } from '../guide/HowToRead'

import { MessageCircle } from 'lucide-react'
import { useEffect } from 'react'

import { TrendChart } from '../LongTermTrends/TrendChart'
import { noteBox } from '../../../components/ui/indicatorTone'
import { fetchEndurance, type Endurance } from './enduranceApi'
import { SkeletonCard } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'


const SHOWN = 20

function percent(value: number): string {
  const rounded = Math.round(value)
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded)} %`
}

function fullDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function duration(minutes: number): string {
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

export function EnduranceCard() {
  const [data, setData] = useRemembered<Endurance | null | undefined>('endurance', undefined)

  useEffect(() => {
    let active = true
    fetchEndurance()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={2} block="h-36" />
  if (!data) return null
  const outings = data.outings.slice(-SHOWN)

  return (
    <section aria-label="Endurance en sortie longue" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Endurance en sortie longue</h2>
        <HowToRead guide="endurance" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Les battements en plus qu’il te faut en deuxième moitié pour avancer pareil, pentes corrigées. Plus c’est bas, mieux tu tiens.
      </p>

      {data.message ? (
        <p className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[14px] text-[var(--oc-text)] ${noteBox(Boolean(data.attention)).box}`}>
          <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${noteBox(Boolean(data.attention)).icon}`} aria-hidden="true" />
          {data.message}
        </p>
      ) : (
        <p className="mt-3 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
          Il faut au moins 3 sorties d’1 h 15 ou plus ces 6 derniers mois, à allure régulière et hors forte chaleur, pour te situer.
        </p>
      )}

      {outings.length >= 3 && (
        <div className="mt-4">
          <TrendChart
            weeks={outings.map(outing => outing.day)}
            ariaLabel="Dérive cardiaque de tes sorties longues"
            series={[{ key: 'drift', label: 'Dérive', values: outings.map(outing => outing.drift_percent), color: 'var(--oc-chart-1)' }]}
            format={percent}
            pointTitle={fullDate}
            irregular
            details={index => {
              const { minutes, temperature_c, hot } = outings[index]
              return [
                duration(minutes),
                ...(temperature_c === null ? [] : [`${Math.round(temperature_c)} °C${hot ? ', chaleur : non comptée' : ''}`]),
              ]
            }}
          />
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">
            {outings.length} dernières sorties longues mesurées. Le fractionné et la haute montagne sont écartés.
          </p>
        </div>
      )}
    </section>
  )
}
