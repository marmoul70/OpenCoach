import type { ReactNode } from 'react'

import {
  ArrowRight,
  Check,
} from 'lucide-react'

import {
  type SessionExecutionDebrief,
} from '../../../core/training/api'

import { CoachNoteCard } from './CoachNoteCard'
import { RepetitionPaces } from './RepetitionPaces'
import { StepReviewView } from './StepReview'
import { useStepReview } from './stepReviewApi'
import {
  getDebriefBadgeClass,
  formatDebriefStatus,
} from './utils'


interface DebriefSectionProps {
  loading: boolean

  debrief:
    SessionExecutionDebrief
    | null
}


export function DebriefSection({
  loading,
  debrief,
}: DebriefSectionProps) {
  const steps = useStepReview(debrief?.trainingSessionId)

  if (loading) {
    return (
      <div
        className="
          flex
          items-center
          gap-2
          py-2
          text-[13px]
          text-[var(--oc-muted)]
         
        "
      >
        <span
          className="
            size-3.5
            shrink-0
            animate-spin
            rounded-full
            border-2
            border-[var(--oc-border)]
            border-t-[var(--oc-accent)]
           
            dark:border-t-[var(--oc-accent)]
          "
          aria-hidden="true"
        />

        Chargement du débriefing…
      </div>
    )
  }


  if (!debrief) {
    return null
  }


  // Débrief depuis la 1.47.0 : le mot du coach remplace la relecture des chiffres.
  const coach = debrief.insights?.coach
  if (coach) {
    return (
      <div className="workout-debrief-card space-y-4">
        <CoachNoteCard note={coach} />
        <StepsOrRepetitions steps={steps} debrief={debrief} />
      </div>
    )
  }


  return (
    <div
      className="
        workout-debrief-card
        space-y-3
      "
    >
      <div
        className="
          flex
          flex-col
          items-start
          gap-2
          sm:flex-row
          sm:justify-between
          sm:gap-3
        "
      >
        <div className="min-w-0">
          <p
            className="
              text-[13px]
              font-semibold
              leading-5
              text-[var(--oc-text)]
             
            "
          >
            {debrief.objective}
          </p>
        </div>

        <span
          className={[
            (
              'shrink-0 rounded-full border '
              + 'px-2 py-0.5 '
              + 'text-[13px] '
              + 'font-semibold'
            ),
            getDebriefBadgeClass(
              debrief.overallStatus,
            ),
          ].join(' ')}
        >
          {formatDebriefStatus(
            debrief.overallStatus,
          )}
        </span>
      </div>


      <p
        className="
          text-[13px]
          leading-5
          text-[var(--oc-text-secondary)]
         
        "
      >
        {debrief.debriefing}
      </p>


      <StepsOrRepetitions steps={steps} debrief={debrief} />

      {debrief.strengths.length > 0 && (
        <div
          className="
            border-t
            border-[var(--oc-border)]
            pt-2.5
           
          "
        >
          <p
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-accent)]
             
            "
          >
            Points forts
          </p>

          <ul
            className="
              mt-1.5
              space-y-1.5
              text-[13px]
              leading-5
              text-[var(--oc-text-secondary)]
             
            "
          >
            {debrief.strengths.map(
              (strength) => (
                <li
                  key={strength}
                  className="
                    flex
                    items-start
                    gap-2
                  "
                >
                  <Check
                    size={13}
                    className="
                      mt-1
                      shrink-0
                      text-[var(--oc-accent)]
                     
                    "
                  />

                  <span>
                    {strength}
                  </span>
                </li>
              ),
            )}
          </ul>
        </div>
      )}


      {debrief.attentionPoints.length > 0 && (
        <div
          className="
            border-t
            border-[var(--oc-border)]
            pt-2.5
           
          "
        >
          <p
            className="
              text-[13px]
              font-bold
                                          text-amber-600
              dark:text-amber-400
            "
          >
            Points d&apos;attention
          </p>

          <ul
            className="
              mt-1.5
              space-y-1.5
              text-[13px]
              leading-5
              text-[var(--oc-text-secondary)]
             
            "
          >
            {debrief.attentionPoints.map(
              (point) => (
                <li
                  key={point}
                  className="
                    flex
                    items-start
                    gap-2
                  "
                >
                  <span
                    className="
                      mt-[7px]
                      size-1.5
                      shrink-0
                      rounded-full
                      bg-amber-500
                      dark:bg-amber-400
                    "
                  />

                  <span>
                    {point}
                  </span>
                </li>
              ),
            )}
          </ul>
        </div>
      )}


      {debrief.insights && debrief.insights.context.length > 0 && (
        <DebriefBlock title="Contexte">
          <ul className="space-y-1.5">
            {debrief.insights.context.map(line => <li key={line}>{line}</li>)}
          </ul>
        </DebriefBlock>
      )}

      {debrief.insights?.comparison && (
        <DebriefBlock title="Par rapport à avant">
          <p>{debrief.insights.comparison}</p>
        </DebriefBlock>
      )}

      {debrief.insights?.nextStep && (
        <div className="flex items-start gap-2 rounded-xl bg-[var(--oc-accent-soft)] p-3 text-[13px] leading-5 text-[var(--oc-text)]">
          <ArrowRight size={15} className="mt-0.5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold">Et maintenant</p>
            <p className="mt-0.5">{debrief.insights.nextStep}</p>
          </div>
        </div>
      )}
    </div>
  )
}


/** Étape par étape si la montre le permet, sinon l'allure des répétitions gardée avec le débrief. */
function StepsOrRepetitions({
  steps,
  debrief,
}: {
  steps: ReturnType<typeof useStepReview>
  debrief: SessionExecutionDebrief
}) {
  if (steps) {
    return (
      <DebriefBlock title="Étape par étape">
        <StepReviewView review={steps} />
      </DebriefBlock>
    )
  }
  if (!debrief.insights?.repetitions) return null
  return (
    <DebriefBlock title="Tes répétitions">
      <RepetitionPaces review={debrief.insights.repetitions} />
    </DebriefBlock>
  )
}


function DebriefBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-[var(--oc-border)] pt-2.5 text-[13px] leading-5 text-[var(--oc-text-secondary)]">
      <p className="font-bold text-[var(--oc-text)]">{title}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}
