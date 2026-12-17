/** « Ton temps » : la fourchette du coach sur une règle, face à l'objectif. Le détail s'ouvre à côté. */

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { activityPath } from '../../activities/activityRoute'
import { openPath } from '../../widgets/openPath'
import { formatPlanDuration, type RacePlan, type RacePlanEffort } from '../racePlanApi'
import { timeAdvice, timeScale } from './raceTiles'


const VERDICTS: Record<string, string> = {
  realistic: 'Objectif réaliste',
  ambitious: 'Objectif ambitieux',
  comfortable: 'Objectif avec de la marge',
}

const effortDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Les sorties qui ont servi au calcul ; toucher une ligne ouvre la sortie. */
function ReferenceEfforts({ efforts }: { efforts: RacePlanEffort[] }) {
  return (
    <section className="mt-5" aria-label="Sorties retenues">
      <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Calculé d’après</h3>
      <ul className="mt-2 divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)]">
        {efforts.map(effort => (
          <li key={`${effort.provider}-${effort.provider_activity_id}`}>
            <button
              type="button"
              onClick={() => openPath(activityPath({ provider: effort.provider, providerActivityId: effort.provider_activity_id }))}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[var(--oc-surface-hover)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[14px] font-semibold text-[var(--oc-text)]">{effort.name || 'Sortie'}</span>
                <span className="block text-[13px] text-[var(--oc-muted)]">
                  {effortDay(effort.day)} · {effort.distance_km.toLocaleString('fr-FR')} km · {effort.elevation_gain_m.toLocaleString('fr-FR')} m D+
                </span>
              </span>
              <span className="shrink-0 text-[14px] font-semibold tabular-nums text-[var(--oc-text)]">{formatPlanDuration(effort.moving_minutes)}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
        Tes meilleurs efforts de l’année au relief et à la longueur comparables, ramenés à cette course. Tes sorties tranquilles ne ralentissent pas l’estimation.
      </p>
    </section>
  )
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

export function RaceTimeCard({ plan, primary, targetMinutes }: {
  plan: RacePlan
  primary: boolean
  targetMinutes?: number
}) {
  const [open, setOpen] = useState(false)
  const low = plan.estimated_time_min_minutes
  const high = plan.estimated_time_max_minutes
  if (low == null || high == null) {
    return (
      <section aria-label="Ton temps" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ton temps</h2>
        <p className="mt-1.5 text-[14px] text-[var(--oc-muted)]">Renseigne ta VMA dans ton profil pour obtenir une estimation.</p>
      </section>
    )
  }
  const scale = timeScale(low, high, targetMinutes ?? null)
  const facts: [string, string][] = [
    ...(plan.verdict ? [['Avis', VERDICTS[plan.verdict] ?? plan.verdict] as [string, string]] : []),
    ...(plan.km_effort != null ? [['Effort', `${plan.km_effort.toLocaleString('fr-FR')} km-effort`] as [string, string]] : []),
    ...(plan.required_vma_percent != null ? [['Ton objectif demande', `${plan.required_vma_percent} % de ta VMA`] as [string, string]] : []),
    ...(plan.recommended_time_minutes != null ? [['À viser', formatPlanDuration(plan.recommended_time_minutes)] as [string, string]] : []),
  ]

  return (
    <section aria-label="Ton temps">
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="block w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]">
        <span className="flex items-center justify-between gap-3">
          <span role="heading" aria-level={2} className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ton temps</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
        </span>
        <span className="mt-2.5 block text-[28px] font-extrabold leading-none tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">
          {formatPlanDuration(low)} à {formatPlanDuration(high)}
        </span>
        <span aria-hidden="true" className="relative mt-9 block h-2.5 rounded-full bg-[var(--oc-surface-muted)]">
          <span
            className="absolute inset-y-0 rounded-full"
            style={{ left: percent(scale.from), width: percent(scale.to - scale.from), background: 'linear-gradient(90deg, color-mix(in srgb, var(--oc-accent) 55%, var(--oc-surface)), var(--oc-accent))' }}
          />
          {scale.target !== null && (
            <span className="absolute -inset-y-[5px] w-1 -translate-x-1/2 rounded-full bg-[var(--oc-warning)]" style={{ left: percent(scale.target) }}>
              <span
                className="absolute bottom-[calc(100%+3px)] whitespace-nowrap text-[13px] font-semibold text-[var(--oc-warning)]"
                style={scale.target < 0.25 ? { left: -8 } : scale.target > 0.75 ? { right: -8 } : { left: '50%', transform: 'translateX(-50%)' }}
              >
                Objectif {formatPlanDuration(targetMinutes ?? 0)}
              </span>
            </span>
          )}
        </span>
        <span aria-hidden="true" className="mt-2 flex justify-between text-[13px] tabular-nums text-[var(--oc-muted)]">
          <span>{formatPlanDuration(scale.low)}</span>
          <span>{formatPlanDuration(scale.high)}</span>
        </span>
        <span className="mt-2.5 block text-[14px] leading-[1.45] text-[var(--oc-text-secondary)]">{timeAdvice(plan, primary)}</span>
      </button>

      {open && (
        <PagePanel eyebrow="Course" title="Ton temps" onClose={() => setOpen(false)}>
          <p className="text-[15px] leading-[1.55] text-[var(--oc-text)]">{plan.summary}</p>
          <dl className="mt-4 divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] px-4">
            {facts.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
                <dt className="text-[var(--oc-muted)]">{label}</dt>
                <dd className="text-right font-semibold text-[var(--oc-text)]">{value}</dd>
              </div>
            ))}
          </dl>
          {(plan.reference_efforts?.length ?? 0) > 0 && <ReferenceEfforts efforts={plan.reference_efforts ?? []} />}
          <p className="mt-3 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
            Un kilomètre-effort compte la distance et le relief : 100 m de D+ valent un kilomètre.
          </p>
        </PagePanel>
      )}
    </section>
  )
}
