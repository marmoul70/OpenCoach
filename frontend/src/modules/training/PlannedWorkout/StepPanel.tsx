/** Panneau d'une étape : le repère à suivre, les autres, le déroulé et comment faire. */

import type { ReactNode } from 'react'
import { Watch } from 'lucide-react'

import type { SessionGuidanceStep } from '../sessionGuidanceApi'

import { mainReading, otherReadings, READING_LABELS, repetitionTime } from './targets'

const TITLE = 'mb-1.5 mt-6 text-[16px] font-bold text-[var(--oc-text)]'

export function StepPanel({ step, advice, onWatch }: {
  step: SessionGuidanceStep
  /** Conseils d'exécution, pour le cœur de séance. */
  advice: string[]
  onWatch: boolean
}) {
  const main = mainReading(step)
  const others = otherReadings(step)
  const chrono = repetitionTime(step)
  const rows = step.intervals ?? []
  const rounds = step.interval_rounds ?? 1
  if (chrono) others.unshift({ label: 'Chrono par répétition', value: chrono })
  if (step.duration_minutes) others.push({ label: 'Durée de l’étape', value: `${step.duration_minutes} min` })

  return (
    <div className="p-1 pb-6">
      {main && (
        <div className="rounded-[14px] bg-[var(--oc-accent-soft)] px-4 py-3.5">
          <p className="flex items-center gap-2 text-[14px] text-[var(--oc-muted)]">
            <Watch className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
            {onWatch && main.kind !== 'rpe' ? 'À suivre sur ta montre' : `À suivre : ${READING_LABELS[main.kind].toLowerCase()}`}
          </p>
          <p className="mt-1 text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.035em] text-[var(--oc-accent)]">
            {main.value} <span className="text-[16px] tracking-normal">{main.unit}</span>
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <h3 className={TITLE}>Déroulé</h3>
          {rounds > 1 && <p className="text-[15px] font-bold text-[var(--oc-accent)]">{rounds} fois :</p>}
          <ol className="divide-y divide-[var(--oc-border)]">
            {rows.map((row, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2.5 text-[15px]">
                <strong className="text-[var(--oc-text)]">{row.work}</strong>
                {row.recovery && <span className="text-[var(--oc-muted)]">récup. {row.recovery}</span>}
              </li>
            ))}
          </ol>
          <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">
            {step.work_total && `${step.work_total} d’effort au total. `}
            {rows.some(row => row.recovery) && 'Pas de récupération après la dernière répétition : enchaîne avec la suite.'}
          </p>
        </>
      )}

      {others.length > 0 && (
        <>
          <h3 className={TITLE}>Autres repères</h3>
          <dl className="divide-y divide-[var(--oc-border)]">
            {others.map(row => (
              <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
                <dt className="text-[var(--oc-muted)]">{row.label}</dt>
                <dd className="text-right font-bold tabular-nums text-[var(--oc-text)]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <h3 className={TITLE}>Comment faire</h3>
      <p className="whitespace-pre-line text-[15px] leading-[1.55] text-[var(--oc-text-secondary)]">{step.description}</p>
      {advice.length > 0 && <Bullets className="mt-3">{advice}</Bullets>}
    </div>
  )
}

export function Bullets({ children, className = '' }: { children: string[], className?: string }): ReactNode {
  return (
    <ul className={`list-disc space-y-1.5 pl-5 text-[15px] leading-[1.5] text-[var(--oc-text-secondary)] marker:text-[var(--oc-accent)] ${className}`}>
      {children.map(line => <li key={line}>{line}</li>)}
    </ul>
  )
}
