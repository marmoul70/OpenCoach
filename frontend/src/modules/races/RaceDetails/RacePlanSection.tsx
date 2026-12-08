import {
  useEffect,
  useState,
} from 'react'

import {
  ClipboardList,
  LoaderCircle,
} from 'lucide-react'

import {
  fetchRacePlan,
  formatPlanDuration,
} from '../racePlanApi'

import type {
  RacePlan,
} from '../racePlanApi'


const VERDICT_LABELS: Record<string, string> = {
  realistic: 'Objectif réaliste',
  ambitious: 'Objectif ambitieux',
  comfortable: 'Objectif avec de la marge',
}


/**
 * Plan de course personnalisé : estimation, stratégie, intensité,
 * alimentation, matériel et préparation.
 */
export function RacePlanView({
  plan,
}: {
  plan: RacePlan
}) {
  const hasEstimate =
    plan.estimated_time_min_minutes != null
    && plan.estimated_time_max_minutes != null

  return (
    <section
      aria-label="Plan de course"
      className="
        space-y-4
        rounded-[12px]
        border
        border-[var(--oc-success)]/30
        bg-[var(--oc-success-soft)]
        p-4
      "
    >
      <div
        className="
          flex items-center
          gap-2
          font-bold
          text-[var(--oc-text)]
        "
      >
        <span className="text-[var(--oc-success)]">
          <ClipboardList size={16} />
        </span>
        Plan de course
      </div>

      <div className="flex flex-wrap gap-2 text-[13px]">
        {plan.km_effort != null && (
          <span className="rounded-full border border-[var(--oc-border)] px-2.5 py-1">
            {plan.km_effort.toLocaleString('fr-FR')} km-effort
          </span>
        )}
        {hasEstimate && (
          <span className="rounded-full border border-[var(--oc-border)] px-2.5 py-1">
            Estimation {formatPlanDuration(plan.estimated_time_min_minutes!)}
            {' à '}
            {formatPlanDuration(plan.estimated_time_max_minutes!)}
          </span>
        )}
        {plan.verdict && (
          <span
            className="
              rounded-full
              bg-[var(--oc-success-soft)]
              px-2.5 py-1
              font-semibold
              text-[var(--oc-success)]
            "
          >
            {VERDICT_LABELS[plan.verdict] ?? plan.verdict}
          </span>
        )}
      </div>

      <p className="text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
        {plan.summary}
      </p>

      {plan.sections.map(
        (section) => (
          <div key={section.title}>
            <h4
              className="
                mb-1.5
                text-[13px]
                font-bold                                 text-[var(--oc-text)]
              "
            >
              {section.title}
            </h4>
            <ul
              className="
                list-disc
                space-y-1
                pl-5
                text-[13px]
                leading-[1.55]
                text-[var(--oc-text-secondary)]
              "
            >
              {section.items.map(
                (item) => (
                  <li key={item}>{item}</li>
                ),
              )}
            </ul>
          </div>
        ),
      )}
    </section>
  )
}


export function RacePlanSection({
  raceId,
}: {
  raceId: string
}) {
  const [plan, setPlan] = useState<RacePlan | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    fetchRacePlan(raceId)
      .then((result) => {
        if (!cancelled) {
          setPlan(result)
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Impossible de charger le plan de course.',
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [raceId])

  if (error) {
    return (
      <p className="text-[13px] text-[var(--oc-muted)]">
        {error}
      </p>
    )
  }

  if (!plan) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-[var(--oc-muted)]">
        <LoaderCircle size={14} className="animate-spin" />
        Préparation du plan de course…
      </div>
    )
  }

  return <RacePlanView plan={plan} />
}
