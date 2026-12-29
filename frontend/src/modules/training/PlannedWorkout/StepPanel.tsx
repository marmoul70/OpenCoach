/** Panneau d'une étape : le repère à suivre, le déroulé numéroté, les autres repères et comment faire, chacun dans sa carte. */

import type { ReactNode } from 'react'
import { Watch } from 'lucide-react'

import type { SessionGuidanceStep } from '../sessionGuidanceApi'

import { mainReading, otherReadings, READING_LABELS, repetitionTime } from './targets'

const TITLE = 'mb-1 text-[13px] font-semibold text-[var(--oc-muted)]'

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

  const card = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'
  const numbered = rows.length > 1 && rows.every(row => !row.recovery)

  return (
    <div className="space-y-3 pb-6">
      {main && (
        <div className={card}>
          <p className="flex items-center gap-2 text-[13px] text-[var(--oc-muted)]">
            <Watch className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
            {onWatch && main.kind !== 'rpe' ? 'Ta montre te guide à' : `À suivre : ${READING_LABELS[main.kind].toLowerCase()}`}
          </p>
          <p className="mt-1 text-[28px] font-extrabold leading-tight tabular-nums tracking-[-0.035em] text-[var(--oc-accent)]">
            {main.value} <span className="text-[16px] tracking-normal text-[var(--oc-muted)]">{main.unit}</span>
          </p>
          {step.cue && <p className="mt-2 text-[14px] leading-[1.45] text-[var(--oc-text-secondary)]">{step.cue}</p>}
        </div>
      )}

      {rows.length > 0 && (
        <section className={card} aria-label="Déroulé">
          <h3 className={TITLE}>Déroulé{rounds > 1 ? ` · ${rounds} fois` : ''}</h3>
          <ol className="divide-y divide-[var(--oc-border)]">
            {rows.map((row, index) => (
              <li key={index} className="flex items-start gap-3 py-2.5 text-[15px]">
                {rows.length > 1 && <span aria-hidden="true" className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-surface-muted)] text-[13px] font-bold tabular-nums text-[var(--oc-text)]">{index + 1}</span>}
                <span className="min-w-0 flex-1 leading-[1.45]">
                  <span className={numbered ? 'text-[var(--oc-text-secondary)]' : 'font-semibold text-[var(--oc-text)]'}>{row.work}</span>
                  {row.recovery && <span className="block text-[14px] text-[var(--oc-muted)]">récup. {row.recovery}</span>}
                </span>
              </li>
            ))}
          </ol>
          {(step.work_total || rows.some(row => row.recovery)) && (
            <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
              {step.work_total && `${step.work_total} d’effort au total. `}
              {rows.some(row => row.recovery) && 'Pas de récupération après la dernière répétition : enchaîne avec la suite.'}
            </p>
          )}
        </section>
      )}

      {others.length > 0 && (
        <section className={card} aria-label="Autres repères">
          <h3 className={TITLE}>Autres repères</h3>
          <dl className="divide-y divide-[var(--oc-border)]">
            {others.map(row => (
              <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
                <dt className="text-[var(--oc-muted)]">{row.label}</dt>
                <dd className="text-right font-bold tabular-nums text-[var(--oc-text)]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className={card} aria-label="Comment faire">
        <h3 className={TITLE}>Comment faire</h3>
        <p className="whitespace-pre-line text-[15px] leading-[1.55] text-[var(--oc-text-secondary)]">{step.description}</p>
        {advice.length > 0 && <Bullets className="mt-3">{advice}</Bullets>}
      </section>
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
