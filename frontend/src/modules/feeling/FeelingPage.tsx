import {
  HeartPulse,
  ShieldCheck,
} from 'lucide-react'

import {
  FeelingWidgets,
} from './FeelingWidgets'

import { PageHeader } from '../../design-system/components/PageHeader'


export function FeelingPage() {
  return (
    <main
      className="
        oc-app-shell
        min-h-screen
      "
    >
      <div
        className="
          mx-auto
          max-w-[1120px]
          px-3
          py-4
          sm:px-5
          lg:py-5
        "
      >
        <PageHeader
          eyebrow="Check-in quotidien"
          title="Ressenti"
          description="Quelques secondes pour aider OpenCoach à adapter intelligemment ta journée."
        />


        <section
          className="
            relative
            mb-3
            overflow-hidden
            rounded-[15px]
            border
            border-white/[0.07]
            bg-[#141917]
            p-5
            text-white
            shadow-[0_12px_38px_rgba(4,12,8,0.10)]
            sm:p-6
          "
        >
          <div
            className="
              pointer-events-none
              absolute
              -right-24
              -top-28
              h-64
              w-64
              rounded-full
              bg-[var(--oc-accent-soft)]
              blur-3xl
            "
          />

          <div
            className="
              relative
              flex
              flex-col
              gap-5
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <div className="max-w-2xl">
              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >
                <div
                  className="
                    flex
                    h-8
                    w-8
                    items-center
                    justify-center
                    rounded-[9px]
                    bg-[var(--oc-accent-soft)]
                    text-[var(--oc-accent)]
                  "
                >
                  <HeartPulse
                    className="
                      h-4
                      w-4
                    "
                  />
                </div>

                <span
                  className="
                    text-[var(--oc-type-label)]
                    font-bold
                                                            text-[var(--oc-accent)]
                  "
                >
                  État du jour
                </span>
              </div>

              <h2
                className="
                  mt-4
                  text-[var(--oc-type-section-title)]
                  font-bold
                  tracking-[-0.03em]
                  text-white
                "
              >
                Comment tu te sens aujourd’hui ?
              </h2>

              <p
                className="
                  mt-2
                  max-w-xl
                  text-[var(--oc-type-body)]
                  leading-5
                  text-white/65
                "
              >
                Ton énergie, ton confort et ta disponibilité
                complètent les données de récupération
                utilisées par le Coach.
              </p>


              <div
                className="
                  mt-4
                  flex
                  items-center
                  gap-2
                  border-t
                  border-white/[0.07]
                  pt-3
                  text-[var(--oc-type-secondary)]
                  text-white/60
                "
              >
                <ShieldCheck
                  className="
                    h-3.5
                    w-3.5
                    text-[var(--oc-accent)]
                  "
                />

                Les réponses sont enregistrées
                automatiquement.
              </div>
            </div>


            <div
              className="
                hidden
                h-20
                w-20
                shrink-0
                items-center
                justify-center
                rounded-full
                border
                border-white/[0.06]
                bg-white/[0.025]
                lg:flex
              "
            >
              <HeartPulse
                className="
                  h-8
                  w-8
                  text-[var(--oc-accent)]
                "
                strokeWidth={1.7}
              />
            </div>
          </div>
        </section>


        <FeelingWidgets />
      </div>
    </main>
  )
}
