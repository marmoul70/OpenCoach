import type {
  ReactNode,
} from 'react'

import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock3,
  Gauge,
  MapPin,
  Target,
} from 'lucide-react'

import {
  PersonalAdviceSection,
} from './PersonalAdviceSection'

import type {
  SessionGuidance,
  SessionGuidanceIntensityTarget,
  SessionGuidanceStep,
} from './sessionGuidanceApi'


interface Props {
  guidance: SessionGuidance
  contextOpen?: boolean
}


export function SessionGuidancePanel({
  guidance,
  contextOpen = false,
}: Props) {
  return (
    <div className="training-guidance-v3">
      <div
        className="
          divide-y
          divide-[var(--oc-border)]
        "
      >
        {[
          {
            title: 'Échauffement',
            steps: guidance.warmup,
            emphasized: false,
          },
          {
            title: 'Cœur de séance',
            steps: guidance.main_set,
            emphasized: true,
          },
          {
            title: 'Retour au calme',
            steps: guidance.cooldown,
            emphasized: false,
          },
        ]
          // Une étape vide (renforcement sans échauffement prescrit…)
          // n'est pas affichée ; le cœur de séance reste toujours visible.
          .filter(
            (stage) => stage.emphasized || stage.steps.length > 0,
          )
          .map(
            (stage, index) => (
              <ExecutionStage
                key={stage.title}
                number={index + 1}
                title={stage.title}
                steps={stage.steps}
                emphasized={stage.emphasized}
              />
            ),
          )}
      </div>

      <PersonalAdviceSection
        advice={guidance.personal_advice ?? []}
      />

      <details
        open={contextOpen}
        className="
          workout-coach-context
          overflow-hidden
          rounded-xl
          border
          border-[var(--oc-border)] border-[var(--oc-border)]
          bg-[var(--oc-surface)] bg-[var(--oc-surface)]
        "
      >
        <summary
          className="
            cursor-pointer
            list-none
            px-4 py-3
            font-semibold
            text-[var(--oc-text)] text-[var(--oc-text)]
          "
        >
          <div
            className="
              flex
              items-center
              justify-between
              gap-3
            "
          >
            <span>
              Conseils & contexte
            </span>

            <span
              className="
                text-[13px]
                font-normal
                text-[var(--oc-muted)] text-[var(--oc-muted)]
              "
            >
              Objectif, terrain, conseils
            </span>
          </div>
        </summary>

        <div
          className="
            space-y-5
            border-t
            border-[var(--oc-border)] border-[var(--oc-border)]
            p-4
          "
        >
          <section
            className="
              workout-objective-card
              rounded-xl
              border
              border-[var(--oc-accent)]/30
              bg-[var(--oc-accent-soft)]
              p-4
            "
          >
            <div
              className="
                flex
                items-start
                gap-3
              "
            >
              <Target
                size={18}
                className="
                  mt-0.5
                  shrink-0
                  text-[var(--oc-accent)]
                "
              />

              <div>
                <p
                  className="
                    text-[13px]
                    font-semibold
                                                            text-[var(--oc-accent)]
                  "
                >
                  Objectif
                </p>

                <p
                  className="
                    mt-1
                    text-sm
                    font-semibold
                    leading-6
                    text-[var(--oc-text)] text-[var(--oc-text)]
                  "
                >
                  {guidance.objective}
                </p>
              </div>
            </div>
          </section>

          <GuidanceSection
            title="Pourquoi ?"
            icon={
              <Brain size={18} />
            }
          >
            <p>
              {guidance.coach_rationale}
            </p>
          </GuidanceSection>

          <GuidanceSection
            title="Terrain"
            icon={
              <MapPin size={18} />
            }
          >
            <p>
              {
                guidance
                  .terrain_recommendation
              }
            </p>
          </GuidanceSection>

          {guidance.preparation.length > 0 && (
            <GuidanceSection
              title="Avant"
              icon={
                <CheckCircle2
                  size={18}
                />
              }
            >
              <BulletList
                values={
                  guidance.preparation
                }
              />
            </GuidanceSection>
          )}

          {guidance.execution_advice.length > 0 && (
            <GuidanceSection
              title="Conseils"
              icon={
                <Gauge size={18} />
              }
            >
              <BulletList
                values={
                  guidance
                    .execution_advice
                }
              />
            </GuidanceSection>
          )}

          {guidance.warnings.length > 0 && (
            <section
              className="
                rounded-xl
                border
                border-amber-500/20 dark:border-amber-400/20
                bg-amber-500/[0.05] dark:bg-amber-400/[0.055]
                p-4
              "
            >
              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >
                <AlertTriangle
                  size={18}
                  className="
                    text-amber-600 dark:text-amber-400
                  "
                />

                <h3
                  className="
                    font-bold
                    text-[var(--oc-text)] text-[var(--oc-text)]
                  "
                >
                  À éviter
                </h3>
              </div>

              <div
                className="
                  mt-3
                  text-sm
                  leading-6
                  text-[var(--oc-text-secondary)] text-[var(--oc-muted)]
                "
              >
                <BulletList
                  values={
                    guidance.warnings
                  }
                />
              </div>
            </section>
          )}

          {guidance.analysis_targets.length > 0 && (
            <div
              className="
                flex
                flex-wrap
                gap-2
              "
            >
              {
                guidance
                  .analysis_targets
                  .map(
                    (target) => (
                      <span
                        key={target}
                        className="
                          inline-flex
                          items-center
                          rounded-full
                          border
                          border-[var(--oc-border)]
                          bg-[var(--oc-surface)]
                          px-2.5
                          py-1
                          text-[13px]
                          font-medium
                          text-[var(--oc-muted)]
                          border-[var(--oc-border)]
                          bg-[var(--oc-surface)]/[0.025]
                          text-[var(--oc-muted)]
                        "
                      >
                        {
                          formatAnalysisTarget(
                            target,
                          )
                        }
                      </span>
                    ),
                  )
              }
            </div>
          )}
        </div>
      </details>
    </div>
  )
}


function ExecutionStage({
  number,
  title,
  steps,
  emphasized = false,
}: {
  number: number
  title: string
  steps: SessionGuidanceStep[]
  emphasized?: boolean
}) {
  return (
    <section
      className="
        training-guidance-v3__stage
        relative
        pb-4
        last:pb-0
      "
    >
      <div
        className="
          flex
          items-center
          gap-2.5
        "
      >
        <span
          className={[
            (
              'relative z-10 '
              + 'flex size-6 shrink-0 '
              + 'items-center justify-center '
              + 'rounded-full border '
              + 'text-[13px] font-bold'
            ),
            emphasized
              ? (
                  'border-[var(--oc-accent)]/30 '
                  + 'bg-[var(--oc-accent)] '
                  + 'text-[var(--oc-text)]'
                )
              : (
                  'border-[var(--oc-border)] '
                  + 'bg-[var(--oc-surface)] '
                  + 'text-[var(--oc-muted)] '
                  + 'border-[var(--oc-border)] '
                  + 'bg-[var(--oc-surface)] '
                  + 'text-[var(--oc-muted)]'
                ),
          ].join(' ')}
        >
          {number}
        </span>

        <h3
          className={[
            (
              'training-guidance-v3__stage-title '
              + 'text-[13px] '
              + 'font-bold '
              + ''
            ),
            emphasized
              ? (
                  'text-[var(--oc-accent)] '
                  + ''
                )
              : (
                  'text-[var(--oc-text)] '
                  + 'text-[var(--oc-text-secondary)]'
                ),
          ].join(' ')}
        >
          {title}
        </h3>
      </div>


      <div
        aria-hidden="true"
        className="
          absolute
          bottom-0
          left-[11.5px]
          top-7
          w-px
          bg-[var(--oc-border-strong)]
          bg-[var(--oc-surface)]/[0.07]
        "
      />


      <div
        className="
          mt-1.5
        "
      >
        {steps.length > 0 ? (
          <div className="space-y-2.5">
            {steps.map(
              (
                step,
                index,
              ) => (
                <GuidanceStepCard
                  key={
                    `${step.title}-${index}`
                  }
                  step={step}
                  stageTitle={title}
                  emphasized={
                    emphasized
                  }
                />
              ),
            )}
          </div>
        ) : (
          <p
            className="
              text-[13px]
              text-[var(--oc-muted)]
              text-[var(--oc-muted)]
            "
          >
            Aucune consigne spécifique.
          </p>
        )}
      </div>
    </section>
  )
}

function GuidanceSection({
  title,
  icon,
  children,
}: {
  title: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div
        className="
          mb-3
          flex items-center
          gap-2
        "
      >
        {icon && (
          <span
            className="
              text-[var(--oc-accent)]
            "
          >
            {icon}
          </span>
        )}

        <h3
          className="
            font-bold
            text-[var(--oc-text)] text-[var(--oc-text)]
          "
        >
          {title}
        </h3>
      </div>

      <div
        className="
          text-sm
          leading-6
          text-[var(--oc-text-secondary)] text-[var(--oc-muted)]
        "
      >
        {children}
      </div>
    </section>
  )
}



function GuidanceStepCard({
  step,
  stageTitle,
  emphasized,
}: {
  step: SessionGuidanceStep
  stageTitle: string
  emphasized: boolean
}) {
  const hasIntervalStructure = (
    step.repetitions != null
    && step.work_distance_meters != null
  )

  const hasRepetitionDuration = (
    step.repetition_fast_seconds != null
    && step.repetition_slow_seconds != null
  )

  const showTitle =
    !isRedundantStepTitle(
      stageTitle,
      step.title,
    )

  return (
    <div
      className={[
        (
          'training-guidance-v3__step '
          + 'min-w-0'
        ),
        emphasized
          ? (
              'rounded-[10px] '
              + 'border border-[var(--oc-accent)]/30 '
              + 'bg-[var(--oc-accent-soft)] '
              + 'px-3 py-2.5 '
              + ' '
              + ''
            )
          : (
              'py-1'
            ),
      ].join(' ')}
    >
      <div
        className="
          flex
          flex-col-reverse
          items-start
          gap-x-3
          gap-y-1
          sm:flex-row
          sm:justify-between
        "
      >
        <div className="min-w-0">
          {showTitle && (
            <p
              className="
                training-guidance-v3__step-title
                text-[13px]
                font-semibold
                leading-5
                text-[var(--oc-text)]
                text-[var(--oc-text)]
              "
            >
              {step.title}
            </p>
          )}

          {step.description && (
            <p
              className={[
                (
                  'training-guidance-v3__step-description '
                  + 'whitespace-pre-line '
                  + 'text-[13px] leading-[1.5] '
                  + 'text-[var(--oc-muted)] '
                  + 'text-[var(--oc-muted)]'
                ),
                showTitle
                  ? 'mt-1'
                  : '',
              ].join(' ')}
            >
              {step.description}
            </p>
          )}
        </div>


        {step.duration_minutes != null && (
          <span
            className="
              inline-flex
              shrink-0
              self-start
              items-center
              gap-1
              rounded-[6px]
              bg-[var(--oc-surface-muted)]
              px-1.5
              py-0.5
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
              bg-[var(--oc-surface)]/[0.055]
              text-[var(--oc-muted)]
            "
          >
            <Clock3
              size={10}
            />

            {step.duration_minutes} min
          </span>
        )}
      </div>


      {(step.intervals?.length ?? 0) > 0 && <IntervalRows step={step} />}

      {hasIntervalStructure && (
        <div
          className="
            training-guidance-v3__interval
            mt-2.5
            border-t
            border-[var(--oc-border)]
            pt-2.5
            border-[var(--oc-border)]
          "
        >
          <div
            className="
              flex
              flex-wrap
              items-baseline
              justify-between
              gap-x-3
              gap-y-1
            "
          >
            <div>
              <p
                className="
                  text-[13px]
                  font-bold
                                                      text-[var(--oc-accent)]
                 
                "
              >
                Effort
              </p>

              <p
                className="
                  mt-0.5
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text)]
                  text-[var(--oc-text)]
                "
              >
                {step.work_distance_meters} m
                {' '}
                / répétition
              </p>
            </div>


            {hasRepetitionDuration && (
              <p
                className="
                  text-[13px]
                  font-semibold
                  text-[var(--oc-muted)]
                  text-[var(--oc-muted)]
                "
              >
                {
                  formatDuration(
                    step.repetition_fast_seconds!,
                  )
                }
                {'–'}
                {
                  formatDuration(
                    step.repetition_slow_seconds!,
                  )
                }
              </p>
            )}
          </div>


          {step.intensity_targets.length > 0 && (
            <IntensityTargets
              targets={
                step.intensity_targets
              }
            />
          )}


          {(
            step.intensity_targets.length === 0
            && (
              step.intensity_target
              || step.heart_rate_target
            )
          ) && (
            <div
              className="
                mt-2.5
                flex
                flex-wrap
                gap-x-4
                gap-y-1.5
              "
            >
              {step.intensity_target && (
                <CompactTarget
                  label="Intensité"
                  value={
                    formatIntensity(
                      step.intensity_target,
                    )
                  }
                />
              )}

              {step.heart_rate_target && (
                <CompactTarget
                  label="FC"
                  value={
                    step.heart_rate_target
                  }
                />
              )}
            </div>
          )}


          {step.recovery_description && (
            <div
              className="
                mt-1.5
                flex
                flex-wrap
                items-center
                gap-1.5
                border-t
                border-[var(--oc-border)]
                pt-2
                border-[var(--oc-border)]
              "
            >
              <span
                className="
                  rounded-[5px]
                  bg-[var(--oc-accent-soft)]
                  px-1.5
                  py-0.5
                  text-[13px]
                  font-bold
                                                      text-[var(--oc-accent)]
                 
                 
                "
              >
                Récupération
              </span>

              <span
                className="
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text-secondary)]
                  text-[var(--oc-text-secondary)]
                "
              >
                {step.recovery_description}
              </span>
            </div>
          )}
        </div>
      )}


      {(
        !hasIntervalStructure
        && hasRepetitionDuration
      ) && (
        <div
          className="
            mt-2.5
            flex
            items-baseline
            justify-between
            gap-3
            border-t
            border-[var(--oc-border)]
            pt-2
            border-[var(--oc-border)]
          "
        >
          <span
            className="
              text-[13px]
              font-semibold
                                          text-[var(--oc-muted)]
            "
          >
            Cible
          </span>

          <span
            className="
              text-[13px]
              font-semibold
              text-[var(--oc-text)]
              text-[var(--oc-text-secondary)]
            "
          >
            {
              formatDuration(
                step.repetition_fast_seconds!,
              )
            }
            {'–'}
            {
              formatDuration(
                step.repetition_slow_seconds!,
              )
            }
          </span>
        </div>
      )}


      {(
        !hasIntervalStructure
        && step.intensity_targets.length > 0
      ) && (
        <IntensityTargets
          targets={
            step.intensity_targets
          }
        />
      )}


      {(
        !hasIntervalStructure
        && step.intensity_targets.length === 0
        && (
          step.intensity_target
          || step.heart_rate_target
          || step.recovery_description
        )
      ) && (
        <div
          className="
            mt-2
            flex
            flex-wrap
            gap-x-4
            gap-y-1.5
          "
        >
          {step.intensity_target && (
            <CompactTarget
              label="Intensité"
              value={
                formatIntensity(
                  step.intensity_target,
                )
              }
            />
          )}

          {step.heart_rate_target && (
            <CompactTarget
              label="FC"
              value={
                step.heart_rate_target
              }
            />
          )}

          {step.recovery_description && (
            <CompactTarget
              label="Récupération"
              value={
                step.recovery_description
              }
            />
          )}
        </div>
      )}
    </div>
  )
}


/** Déroulé du travail : quoi faire, combien de fois, et le repos entre deux. */
function IntervalRows({ step }: { step: SessionGuidanceStep }) {
  const rows = step.intervals ?? []
  const rounds = step.interval_rounds ?? 1
  const hasRecovery = rows.some((row) => row.recovery)

  return (
    <div className="mt-2.5 border-t border-[var(--oc-border)] pt-2.5">
      {rounds > 1 && (
        <p className="mb-1 text-sm font-bold text-[var(--oc-accent)]">{rounds} fois :</p>
      )}
      <ol className="space-y-1.5">
        {rows.map((row, index) => (
          <li key={index} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-base font-bold text-[var(--oc-text)]">{row.work}</span>
            {row.recovery && (
              <span className="text-[13px] text-[var(--oc-text-secondary)]">repos {row.recovery}</span>
            )}
          </li>
        ))}
      </ol>
      {(step.work_total || hasRecovery) && (
        <p className="mt-1.5 text-[13px] text-[var(--oc-muted)]">
          {step.work_total && `${step.work_total} d’effort au total. `}
          {hasRecovery && 'Pas de repos après la dernière répétition : enchaîne avec la suite.'}
        </p>
      )}
    </div>
  )
}


function CompactTarget({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <span
      className="
        text-[13px]
        text-[var(--oc-muted)]
        text-[var(--oc-muted)]
      "
    >
      <span
        className="
          font-semibold
          text-[var(--oc-text-secondary)]
          text-[var(--oc-muted)]
        "
      >
        {label}
      </span>

      {' · '}

      {value}
    </span>
  )
}


function isRedundantStepTitle(
  stageTitle: string,
  stepTitle: string,
): boolean {
  const normalize = (
    value: string,
  ) => (
    value
      .normalize('NFD')
      .replace(
        /[\u0300-\u036f]/g,
        '',
      )
      .trim()
      .toLowerCase()
  )

  const stage =
    normalize(
      stageTitle,
    )

  const step =
    normalize(
      stepTitle,
    )


  if (stage === step) {
    return true
  }


  if (
    stage === 'echauffement'
    && (
      step === 'course facile'
      || step === 'mise en route'
    )
  ) {
    return true
  }


  if (
    stage === 'retour au calme'
    && (
      step === 'course facile'
      || step === 'footing facile'
      || step === 'recuperation'
    )
  ) {
    return true
  }


  return false
}

function IntensityTargets({
  targets,
}: {
  targets:
    SessionGuidanceIntensityTarget[]
}) {
  const heartRate = targets.find(
    (target) =>
      target.reference
      === 'heart_rate'
      || target.reference
      === 'heart_rate_reserve',
  )

  const vma = targets.find(
    (target) =>
      target.reference
      === 'vma_percent',
  )

  const rpe = targets.find(
    (target) =>
      target.reference
      === 'rpe',
  )

  const values = [
    heartRate
      ? {
          title: 'FC',
          value: formatRange(
            heartRate.minimum,
            heartRate.maximum,
            'bpm',
          ),
        }
      : null,

    vma
      ? {
          title: 'VMA',
          value: formatRange(
            vma.minimum,
            vma.maximum,
            '%',
          ),
        }
      : null,

    (
      vma?.speed_min_kmh != null
      && vma.speed_max_kmh != null
    )
      ? {
          title: 'Vitesse',
          value: (
            `${formatDecimal(
              vma.speed_min_kmh,
            )}–${formatDecimal(
              vma.speed_max_kmh,
            )} km/h`
          ),
        }
      : null,

    (
      vma?.pace_fastest_seconds_per_km != null
      && vma.pace_slowest_seconds_per_km != null
    )
      ? {
          title: 'Allure',
          value: (
            `${formatPace(
              vma.pace_slowest_seconds_per_km,
            )}–${formatPace(
              vma.pace_fastest_seconds_per_km,
            )}/km`
          ),
        }
      : null,

    rpe
      ? {
          title: 'Effort',
          value: formatRange(
            rpe.minimum,
            rpe.maximum,
            '/10',
          ),
        }
      : null,
  ].filter(
    (
      item,
    ): item is {
      title: string
      value: string
    } => item !== null,
  )

  return (
    <div
      className="
        training-guidance-v3__targets
        mt-2.5
        flex
        flex-wrap
        items-center
        gap-x-2
        gap-y-1.5
        border-t
        border-[var(--oc-border)]
        pt-2.5
        border-[var(--oc-border)]
      "
    >
      {values.map(
        (
          item,
          index,
        ) => (
          <div
            key={
              item.title
            }
            className="
              flex
              items-center
              gap-2
            "
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className="
                  hidden
                  text-[13px]
                  text-[var(--oc-muted)]
                  sm:inline
                  text-[var(--oc-text-secondary)]
                "
              >
                •
              </span>
            )}

            <IntensityValue
              title={
                item.title
              }
              value={
                item.value
              }
            />
          </div>
        ),
      )}
    </div>
  )
}

function IntensityValue({
  title,
  value,
}: {
  title: string
  value: string
}) {
  return (
    <div
      className="
        training-guidance-v3__target-value
        inline-flex
        items-center
        gap-1.5
        whitespace-nowrap
      "
    >
      <span
        className="
          rounded-[5px]
          bg-[var(--oc-surface-muted)]
          px-1.5
          py-0.5
          text-[13px]
          font-bold
                              text-[var(--oc-muted)]
          bg-[var(--oc-surface)]/[0.055]
          text-[var(--oc-muted)]
        "
      >
        {title}
      </span>

      <span
        className="
          text-[13px]
          font-semibold
          text-[var(--oc-text-secondary)]
          text-[var(--oc-text-secondary)]
        "
      >
        {value}
      </span>
    </div>
  )
}

function BulletList({
  values,
}: {
  values: string[]
}) {
  return (
    <ul
      className="
        list-disc
        space-y-2
        pl-5
      "
    >
      {values.map(
        (value) => (
          <li key={value}>
            {value}
          </li>
        ),
      )}
    </ul>
  )
}


function formatRange(
  minimum: number,
  maximum: number,
  unit: string,
): string {
  return (
    `${formatDecimal(minimum)}`
    + `–${formatDecimal(maximum)} `
    + unit
  )
}


function formatDecimal(
  value: number,
): string {
  return new Intl.NumberFormat(
    'fr-FR',
    {
      maximumFractionDigits: 1,
    },
  ).format(
    value,
  )
}


function formatDuration(
  seconds: number,
): string {
  if (seconds < 60) {
    return (
      `${new Intl.NumberFormat(
        'fr-FR',
        {
          maximumFractionDigits: 1,
        },
      ).format(seconds)} s`
    )
  }

  const rounded = Math.round(
    seconds,
  )

  const minutes = Math.floor(
    rounded / 60,
  )

  const remaining =
    rounded % 60

  return (
    `${minutes}:`
    + `${remaining}`
      .padStart(
        2,
        '0',
      )
  )
}


function formatPace(
  secondsPerKm: number,
): string {
  const rounded = Math.round(
    secondsPerKm,
  )

  const minutes = Math.floor(
    rounded / 60,
  )

  const seconds =
    rounded % 60

  return (
    `${minutes}:`
    + `${seconds}`
      .padStart(
        2,
        '0',
      )
  )
}


function formatIntensity(
  value: string,
): string {
  const labels:
    Record<string, string> = {
      easy: 'Facile',
      moderate: 'Modérée',
      hard: 'Élevée',
      very_hard: 'Très élevée',
      'très facile':
        'Très facile',
      facile: 'Facile',
    }

  return (
    labels[value]
    ?? value
  )
}


function formatAnalysisTarget(
  value: string,
): string {
  const labels:
    Record<string, string> = {
      duration: 'Durée',
      distance: 'Distance',
      pace: 'Allure',
      speed: 'Vitesse',
      heart_rate:
        'Fréquence cardiaque',
      max_heart_rate:
        'FC maximale',
      heart_rate_drift:
        'Dérive cardiaque',
      elevation_gain: 'D+',
      elevation_loss: 'D−',
      interval_consistency:
        'Régularité',
      recovery: 'Récupération',
      cadence: 'Cadence',
      nutrition: 'Nutrition',
      training_load:
        'Charge',
      completion:
        'Réalisation',
      perceived_effort:
        'Ressenti',
      wellness:
        'Bien-être',
      fatigue: 'Fatigue',
      sleep: 'Sommeil',
    }

  return (
    labels[value]
    ?? value.replaceAll(
      '_',
      ' ',
    )
  )
}
