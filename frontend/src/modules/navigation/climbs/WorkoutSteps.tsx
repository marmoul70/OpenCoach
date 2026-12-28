/** Déroulé d'une séance de côte faite depuis un lieu : aller, répétitions, retour, total face au prévu. */

import type { WorkoutPlan } from './climbApi'
import { distanceText, minutesText } from './climbRules'
import { durationText, overtime } from './workoutRules'


export function WorkoutSteps({ plan, downhill }: { plan: WorkoutPlan, downhill: boolean }) {
  const effort = downhill ? 'descente' : 'montée'
  const steps = [
    { label: 'Aller', value: `${distanceText(plan.approach_m)} · environ ${durationText(plan.approach_seconds)}`, hint: 'En endurance facile, c’est ton échauffement.' },
    {
      label: 'Sur la côte',
      value: `${plan.repetitions} × ${minutesText(plan.work_seconds)} en ${effort}`,
      hint: `Sur ${distanceText(plan.rep_m)}, puis retour au départ en trottinant (environ ${minutesText(plan.rest_seconds)}).`,
    },
    { label: 'Retour', value: `${distanceText(plan.back_m)} · environ ${durationText(plan.back_seconds)}`, hint: 'Par le même chemin, jusqu’au point de départ.' },
  ]
  const over = overtime(plan)
  return (
    <div className="space-y-4">
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={step.label} className="flex gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--oc-accent-solid)] text-[13px] font-bold text-white" aria-hidden="true">{index + 1}</span>
            <span className="min-w-0">
              <span className="block text-[13px] text-[var(--oc-muted)]">{step.label}</span>
              <span className="block text-[15px] font-bold tabular-nums text-[var(--oc-text)]">{step.value}</span>
              <span className="block text-[13px] leading-snug text-[var(--oc-text-secondary)]">{step.hint}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className={`rounded-[12px] border px-3 py-2.5 ${over ? 'border-[var(--oc-warning)] bg-[var(--oc-warning-soft)]' : 'border-[var(--oc-border)]'}`}>
        <p className="text-[13px] text-[var(--oc-muted)]">Au total</p>
        <p className="text-[17px] font-extrabold tabular-nums text-[var(--oc-text)]">
          environ {durationText(plan.total_seconds)}
          {plan.planned_seconds ? <span className="text-[14px] font-semibold text-[var(--oc-text-secondary)]"> · {durationText(plan.planned_seconds)} prévues</span> : null}
        </p>
        {over && <p className="text-[14px] font-semibold text-[var(--oc-text)]">{over}</p>}
      </div>
      <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
        {plan.notes.map(note => <li key={note}>{note}</li>)}
        {plan.straight && <li>Pas d’itinéraire trouvé pour l’aller : il est tracé en ligne droite, retouche-le dans l’éditeur.</li>}
      </ul>
    </div>
  )
}
