/** Dessin d'une séance de course (barres) ou icône de la famille pour le reste. */

import { Dumbbell, Flame, Footprints, Gauge, PersonStanding, StretchHorizontal, Wind, type LucideIcon } from 'lucide-react'

import { sketchFromExample } from './sessionSketch'


const FAMILY_ICONS: Record<string, LucideIcon> = {
  strength_legs: Dumbbell,
  strength_body: Dumbbell,
  gym: Dumbbell,
  hiit: Flame,
  mobility: StretchHorizontal,
  drills: Footprints,
  proprioception: PersonStanding,
  breathing: Wind,
  tests: Gauge,
}

const WIDTH = 64
const HEIGHT = 30

export function SessionSketch({ family, example }: { family: string, example: string }) {
  const Icon = FAMILY_ICONS[family]
  if (Icon) {
    return (
      <span aria-hidden="true" className="flex h-[30px] w-16 shrink-0 items-center justify-center rounded-[8px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
        <Icon className="h-4 w-4" />
      </span>
    )
  }
  const parts = sketchFromExample(example)
  const total = parts.reduce((sum, part) => sum + part.weight, 0)
  const gap = parts.length > 1 ? 1.5 : 0
  const room = WIDTH - gap * (parts.length - 1)
  let x = 0
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-[30px] w-16 shrink-0">
      {parts.map((part, index) => {
        const width = Math.max(1.5, part.weight / total * room)
        const height = part.kind === 'work' ? (parts.length === 1 ? 16 : 24 * (part.height ?? 1)) : part.kind === 'easy' ? 10 : 6
        const rect = (
          <rect
            key={index}
            x={x}
            y={HEIGHT - height}
            width={width}
            height={height}
            rx={1.5}
            fill={part.kind === 'work' ? 'var(--oc-accent)' : 'color-mix(in srgb, var(--oc-accent) 28%, transparent)'}
          />
        )
        x += width + gap
        return rect
      })}
    </svg>
  )
}
