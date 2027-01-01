/**
 * « Ressenti et charge » : la charge du jour (barres) au-dessus des notes
 * du check-in (cœurs = énergie, étoiles = bien-être), sur la même période.
 * Deux graphiques empilés plutôt qu'un double axe : les échelles diffèrent.
 */

import { HowToRead } from '../guide/HowToRead'

import { Heart, MessageCircle, Star } from 'lucide-react'
import { useEffect } from 'react'

import { TrendChart } from '../LongTermTrends/TrendChart'
import { fetchFeelingLoad, type FeelingLoad } from './feelingLoadApi'
import { dayTitle } from './dayTitle'
import { RatingStrips } from './RatingStrips'
import { noteBox } from '../../../components/ui/indicatorTone'
import { useRemembered } from '../../../core/cache/remembered'

const LOAD_COLOR = 'var(--oc-neutral-mark)'
export function FeelingLoadCard() {
  const [data, setData] = useRemembered<FeelingLoad | null>('feeling-load', null)

  useEffect(() => {
    let active = true
    fetchFeelingLoad()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  if (!data) return null
  const labels = data.days.map(day => day.day)
  const answers = data.days.filter(day => day.energy !== null).length

  return (
    <section aria-label="Ressenti et charge" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ressenti et charge</h2>
        <HowToRead guide="feeling_load" />
      </div>
      <p className="text-[13px] text-[var(--oc-muted)]">Les 8 dernières semaines, jour par jour.</p>

      {data.insight ? (
        <p className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[14px] text-[var(--oc-text)] ${noteBox(Boolean(data.attention)).box}`}>
          <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${noteBox(Boolean(data.attention)).icon}`} aria-hidden="true" />
          {data.insight}
        </p>
      ) : answers < 3 ? (
        <p className="mt-3 text-[13px] text-[var(--oc-text-secondary)]">
          Réponds au check-in chaque jour : après quelques jours, le coach compare ton ressenti à ta charge.
        </p>
      ) : null}

      <h3 className="mt-4 text-[13px] font-semibold text-[var(--oc-muted)]">Charge du jour</h3>
      <div className="mt-1">
        <TrendChart
          weeks={labels}
          kind="bar"
          ariaLabel="Charge d'entraînement par jour"
          series={[{ key: 'load', label: 'Charge', values: data.days.map(day => day.load || null), color: LOAD_COLOR }]}
          format={value => value.toFixed(0)}
          pointTitle={dayTitle}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">Ressenti du check-in</h3>
        <div className="flex gap-3 text-[13px] text-[var(--oc-text-secondary)]">
          <span className="flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />Énergie
          </span>
          <span className="flex items-center gap-1.5">
            <Star className="h-3.5 w-3.5 fill-[var(--oc-accent)] text-[var(--oc-accent)]" aria-hidden="true" />Bien-être
          </span>
        </div>
      </div>
      <RatingStrips data={data} />
    </section>
  )
}
