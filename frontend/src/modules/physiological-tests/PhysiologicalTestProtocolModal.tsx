import {
  useEffect,
  useState,
} from 'react'

import {
  Activity,
  Clock3,
  MapPin,
  ShieldCheck,
} from 'lucide-react'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  getPhysiologicalTestProtocolDetails,
} from './api'

import type {
  PhysiologicalTestProtocolDetails,
  PhysiologicalTestProtocolStep,
} from './api'


interface Props {
  protocol: string
  onClose: () => void
}


export function PhysiologicalTestProtocolModal({
  protocol,
  onClose,
}: Props) {
  const [
    details,
    setDetails,
  ] = useState<
    PhysiologicalTestProtocolDetails
    | null
  >(null)

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    error,
    setError,
  ] = useState(false)


  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(false)

        const value =
          await getPhysiologicalTestProtocolDetails(
            protocol,
          )

        if (!cancelled) {
          setDetails(value)
        }
      } catch {
        if (!cancelled) {
          setError(true)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [
    protocol,
  ])


  return (
    <SidePanel
      open
      onClose={onClose}
      eyebrow="Protocole OpenCoach"
      title={
        details?.title
        ?? 'Test physiologique'
      }
    >
      <div className="space-y-5">
{loading && (
          <div
            className="
              flex min-h-72
              items-center justify-center
            "
          >
            <span
              className="
                h-7
                w-7
                animate-spin
                rounded-full
                border-[2.5px]
                border-[var(--oc-border)]
                border-t-[var(--oc-accent)]
               
                dark:border-t-[var(--oc-accent)]
              "
              aria-hidden="true"
            />
          </div>
        )}


        {error && (
          <div>
            <div
              className="
                rounded-[11px]
                border
                border-rose-500/15
                bg-rose-500/[0.05]
                px-4
                py-3
                text-[13px]
                font-medium
                text-rose-700
                dark:border-rose-400/15
                dark:bg-rose-400/[0.05]
                dark:text-rose-300
              "
            >
              Impossible de charger
              le protocole du test.
            </div>
          </div>
        )}


        {details && (
          <div
            className="
              space-y-5
            "
          >
            <p
              className="
                text-sm leading-6
                text-[var(--oc-muted)]
              "
            >
              {
                details.short_description
              }
            </p>


            <div
              className="
                grid gap-3
                sm:grid-cols-2
              "
            >
              <InfoCard
                icon={
                  <Clock3 size={18} />
                }
                title="Durée estimée"
                value={
                  `${details.total_duration_minutes} min`
                }
              />

              <InfoCard
                icon={
                  <Activity size={18} />
                }
                title="Mesure principale"
                value={
                  details.target_metrics
                    .map(formatMetric)
                    .join(' · ')
                }
              />
            </div>


            <Section
              title="Terrain recommandé"
              icon={
                <MapPin size={18} />
              }
            >
              <p>
                {
                  details.terrain_recommendation
                }
              </p>
            </Section>


            <Section
              title="Avant le test"
            >
              <BulletList
                values={
                  details.preparation
                }
              />
            </Section>


            <StepsSection
              title="Échauffement"
              steps={
                details.warmup
              }
            />


            <StepsSection
              title="Test"
              steps={
                details.test_steps
              }
              emphasized
            />


            <StepsSection
              title="Retour au calme"
              steps={
                details.cooldown
              }
            />


            <Section
              title="Conseils d’exécution"
              icon={
                <ShieldCheck
                  size={18}
                />
              }
            >
              <BulletList
                values={
                  details.execution_advice
                }
              />
            </Section>


            <Section
              title="Quand le résultat peut être invalidé"
            >
              <BulletList
                values={
                  details.invalidation_reasons
                }
              />
            </Section>


            <div
              className="
                rounded-2xl
                bg-[var(--oc-success-soft)]
                p-4
              "
            >
              <p
                className="
                  font-semibold
                  text-[var(--oc-text)]
                "
              >
                Ce qu’OpenCoach analysera
              </p>

              <p
                className="
                  mt-2 text-sm
                  leading-6
                  text-[var(--oc-muted)]
                "
              >
                Distance, allure ou vitesse,
                fréquence cardiaque,
                dénivelé et régularité
                de l’effort lorsque ces
                données sont disponibles.
              </p>
            </div>
          </div>
        )}
      </div>
    </SidePanel>
  )
}


function InfoCard({
  icon,
  title,
  value,
}: {
  icon: React.ReactNode
  title: string
  value: string
}) {
  return (
    <div
      className="
        flex
        items-center
        gap-3
        rounded-[11px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        p-4
       
       
      "
    >
      <span
        className="
          text-[var(--oc-success)]
         
        "
      >
        {icon}
      </span>

      <span>
        <span
          className="
            block
            text-[13px]
            font-medium
            text-[var(--oc-muted)]
           
          "
        >
          {title}
        </span>

        <span
          className="
            text-[13px]
            font-semibold
            text-[var(--oc-text)]
           
          "
        >
          {value}
        </span>
      </span>
    </div>
  )
}


function Section({
  title,
  icon,
  children,
}: {
  title: string
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section>
      <div
        className="
          mb-3
          flex items-center gap-2
        "
      >
        {icon && (
          <span
            className="
              text-[var(--oc-success)]
             
            "
          >
            {icon}
          </span>
        )}

        <h3
          className="
            text-[12.5px]
            font-semibold
            text-[var(--oc-text)]
           
          "
        >
          {title}
        </h3>
      </div>

      <div
        className="
          text-[13px]
          leading-[1.65]
          text-[var(--oc-muted)]
         
        "
      >
        {children}
      </div>
    </section>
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
        space-y-2
        pl-5
        list-disc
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


function StepsSection({
  title,
  steps,
  emphasized = false,
}: {
  title: string
  steps:
    PhysiologicalTestProtocolStep[]
  emphasized?: boolean
}) {
  return (
    <section>
      <h3
        className="
          mb-3
          text-[12.5px]
          font-semibold
          text-[var(--oc-text)]
         
        "
      >
        {title}
      </h3>

      <div className="space-y-3">
        {steps.map(
          (
            step,
            index,
          ) => (
            <div
              key={
                `${step.title}-${index}`
              }
              className={[
                'rounded-xl border p-4',
                emphasized
                  ? (
                      'border-[var(--oc-success)]/30 '
                      + 'bg-[var(--oc-success-soft)] '
                      + ' '
                      + ''
                    )
                  : (
                      'border-[var(--oc-border)] '
                      + 'bg-[var(--oc-surface)] '
                      + ' '
                      + ''
                    ),
              ].join(' ')}
            >
              <div
                className="
                  flex items-center
                  justify-between
                  gap-3
                "
              >
                <p
                  className="
                    text-[13px]
                    font-semibold
                    text-[var(--oc-text)]
                   
                  "
                >
                  {step.title}
                </p>

                {step.duration_minutes
                  != null && (
                    <span
                      className="
                        inline-flex
                        items-center
                        rounded-full
                        border
                        border-[var(--oc-border)]
                        bg-white/70
                        px-2
                        py-0.5
                        text-[8.5px]
                        font-semibold
                        text-[var(--oc-muted)]
                       
                       
                       
                      "
                    >
                      {
                        step.duration_minutes
                      } min
                    </span>
                  )}
              </div>

              <p
                className="
                  mt-2
                  text-[13px]
                  leading-[1.6]
                  text-[var(--oc-muted)]
                 
                "
              >
                {step.description}
              </p>
            </div>
          ),
        )}
      </div>
    </section>
  )
}


function formatMetric(
  metric: string,
): string {
  const labels:
    Record<string, string> = {
      vma: 'VMA',
      max_heart_rate: 'FC max',
      threshold_heart_rate_1:
        'SV1',
      threshold_heart_rate_2:
        'SV2',
    }

  return (
    labels[metric]
    ?? metric.toUpperCase()
  )
}
