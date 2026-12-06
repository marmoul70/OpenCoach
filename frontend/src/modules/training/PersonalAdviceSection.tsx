import type {
  ReactNode,
} from 'react'

import {
  CloudSun,
  Flag,
  Footprints,
  Gauge,
  HeartPulse,
  Mountain,
  Sparkles,
  UserRound,
  Utensils,
} from 'lucide-react'

import type {
  SessionPersonalAdvice,
} from './sessionGuidanceApi'


const ICONS: Record<string, ReactNode> = {
  race: <Flag size={15} />,
  terrain: <Mountain size={15} />,
  nutrition: <Utensils size={15} />,
  equipment: <Footprints size={15} />,
  weather: <CloudSun size={15} />,
  form: <HeartPulse size={15} />,
  pace: <Gauge size={15} />,
  profile: <UserRound size={15} />,
}


/**
 * Conseils personnalisés d'une séance : course visée, terrain,
 * alimentation, chaussures, météo, forme et allures de l'athlète.
 */
export function PersonalAdviceSection({
  advice,
}: {
  advice: SessionPersonalAdvice[]
}) {
  if (advice.length === 0) {
    return null
  }

  return (
    <section
      aria-label="Conseils pour toi"
      className="
        personal-advice
        rounded-xl
        border
        border-emerald-500/20 dark:border-emerald-400/20
        bg-emerald-500/[0.045] dark:bg-emerald-400/[0.055]
        p-4
      "
    >
      <div
        className="
          mb-3
          flex items-center
          gap-2
          font-bold
          text-[var(--oc-text)]
        "
      >
        <span className="text-emerald-600 dark:text-emerald-400">
          <Sparkles size={16} />
        </span>
        Pour toi
      </div>

      <ul className="space-y-3">
        {advice.map(
          (item) => (
            <li
              key={`${item.category}-${item.title}`}
              className="flex items-start gap-3"
            >
              <span
                aria-hidden="true"
                className="
                  mt-0.5
                  shrink-0
                  text-emerald-600 dark:text-emerald-400
                "
              >
                {ICONS[item.category] ?? <Sparkles size={15} />}
              </span>

              <div className="min-w-0">
                <p
                  className="
                    text-[12px]
                    font-semibold
                    text-[var(--oc-text)]
                  "
                >
                  {item.title}
                </p>
                <p
                  className="
                    text-[12px]
                    leading-[1.55]
                    text-[var(--oc-text-secondary)]
                  "
                >
                  {item.message}
                </p>
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  )
}
