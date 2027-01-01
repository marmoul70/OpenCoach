import { Angry, Frown, Laugh, Meh, Smile } from 'lucide-react'

import type { AthleteFeel } from '../../../core/activities'

import { CARD, CARD_TITLE } from './styles'

// Échelle commune : 1 = très facile / en forme … 5 = épuisé.
const FACES = [
  { level: 1, Icon: Laugh, color: 'text-[var(--oc-zone-1)]', name: 'Très facile' },
  { level: 2, Icon: Smile, color: 'text-[var(--oc-zone-2)]', name: 'Facile' },
  { level: 3, Icon: Meh, color: 'text-[var(--oc-zone-3)]', name: 'Modéré' },
  { level: 4, Icon: Frown, color: 'text-[var(--oc-zone-4)]', name: 'Fatigué' },
  { level: 5, Icon: Angry, color: 'text-[var(--oc-zone-5)]', name: 'Épuisé' },
]

const SOURCES: Record<AthleteFeel['source'], string> = {
  coros: 'Noté sur ta montre COROS après la sortie',
  intervals: 'Noté dans Intervals.icu',
}

/** Le « bonhomme » de ressenti saisi par l'athlète en fin de sortie. */
export function AthleteFeelCard({ feel }: { feel: AthleteFeel | null | undefined }) {
  if (!feel) return null
  const face = FACES.find(item => item.level === feel.level) ?? null
  const Icon = face?.Icon ?? Meh
  return (
    <section className={CARD} aria-label="Ton ressenti">
      <h2 className={CARD_TITLE}>Ton ressenti</h2>
      <div className="mt-3 flex items-center gap-3">
        <Icon className={`h-12 w-12 shrink-0 ${face?.color ?? 'text-[var(--oc-muted)]'}`} strokeWidth={1.75} aria-hidden="true" />
        <div>
          <p className="text-lg font-bold text-[var(--oc-text)]">{feel.label}</p>
          <p className="text-[13px] text-[var(--oc-muted-soft)]">{SOURCES[feel.source]}</p>
        </div>
      </div>
      {face && (
        <ol className="mt-3 flex justify-between gap-1" aria-label="Échelle de ressenti">
          {FACES.map(item => (
            <li
              key={item.level}
              title={item.name}
              aria-current={item.level === feel.level ? 'true' : undefined}
              className={`flex flex-1 justify-center rounded-[10px] py-1.5 ${item.level === feel.level ? 'bg-[var(--oc-border)]' : 'opacity-30'}`}
            >
              <item.Icon className={`h-5 w-5 ${item.color}`} aria-hidden="true" />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
