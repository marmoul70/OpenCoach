/**
 * Profil d'altitude du parcours : tronçons colorés (montées en orange,
 * descentes en bleu), points de passage et tronçon sélectionné.
 */

import { useMemo } from 'react'

import {
  SECTION_COLORS,
  type RaceCourse,
} from '../raceCourseApi'


const WIDTH = 640
const HEIGHT = 170
const TOP = 6
const BOTTOM = 2



export function RaceCourseProfile({
  course,
  selected,
  onSelect,
}: {
  course: RaceCourse
  selected: number | null
  onSelect: (index: number | null) => void
}) {
  const geometry = useMemo(() => {
    const points = course.profile.filter(
      (point): point is [number, number] => point[1] !== null,
    )
    if (points.length < 2) {
      return null
    }
    const maxKm = course.distance_km || points[points.length - 1][0]
    const elevations = points.map(point => point[1])
    const low = Math.min(...elevations)
    const high = Math.max(...elevations)
    // Marge pour qu'un parcours plat ne paraisse pas montagneux.
    const span = Math.max(high - low, 80)
    const floor = low - span * 0.08

    const x = (km: number) => (km / maxKm) * WIDTH
    const y = (elevation: number) =>
      TOP + (1 - (elevation - floor) / (span * 1.08)) * (HEIGHT - TOP - BOTTOM)

    const line = points
      .map(([km, elevation], index) => `${index === 0 ? 'M' : 'L'}${x(km).toFixed(1)} ${y(elevation).toFixed(1)}`)
      .join(' ')

    const sectionPaths = course.sections.map(section => {
      const inside = points.filter(([km]) => km >= section.start_km - 0.001 && km <= section.end_km + 0.001)
      if (inside.length < 2) {
        return ''
      }
      const top = inside
        .map(([km, elevation], index) => `${index === 0 ? 'M' : 'L'}${x(km).toFixed(1)} ${y(elevation).toFixed(1)}`)
        .join(' ')
      const base = HEIGHT - BOTTOM
      return `${top} L${x(inside[inside.length - 1][0]).toFixed(1)} ${base} L${x(inside[0][0]).toFixed(1)} ${base} Z`
    })

    const elevationAt = (km: number) => {
      const index = points.findIndex(point => point[0] >= km)
      if (index <= 0) {
        return points[0][1]
      }
      return points[index][1]
    }

    return { line, sectionPaths, x, y, low, high, maxKm, elevationAt }
  }, [course])

  if (!geometry) {
    return (
      <p className="text-[13px] text-[var(--oc-muted)]">
        Le fichier ne contient pas d'altitude : profil indisponible.
      </p>
    )
  }

  const ticks = Array.from(
    { length: Math.floor(geometry.maxKm / tickStep(geometry.maxKm)) + 1 },
    (_, index) => index * tickStep(geometry.maxKm),
    // Le dernier repère toucherait « km », écrit au bout de l'axe.
  ).filter(km => km / geometry.maxKm < 0.9)

  return (
    <div>
      <div className="flex justify-between text-[13px] text-[var(--oc-muted)]">
        <span>{Math.round(geometry.high)} m</span>
        <span>min. {Math.round(geometry.low)} m</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-1 h-[130px] w-full touch-manipulation select-none sm:h-[160px]"
        role="img"
        aria-label={`Profil du parcours, de ${Math.round(geometry.low)} à ${Math.round(geometry.high)} m d'altitude`}
      >
        {course.sections.map((section, index) => (
          <path
            key={section.index}
            d={geometry.sectionPaths[index]}
            fill={SECTION_COLORS[section.kind]}
            opacity={selected === null || selected === section.index ? 0.3 : 0.08}
            className="cursor-pointer transition-opacity"
            onClick={() => onSelect(selected === section.index ? null : section.index)}
          />
        ))}

        <path
          d={geometry.line}
          fill="none"
          stroke="var(--oc-text)"
          strokeWidth={1.6}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />

        {course.waypoints
          .filter(waypoint => waypoint.kind === 'aid')
          .map(waypoint => {
            const cx = geometry.x(waypoint.distance_km)
            const cy = geometry.y(geometry.elevationAt(waypoint.distance_km))
            return (
              <line
                key={`${waypoint.name}-${waypoint.distance_km}`}
                x1={cx}
                x2={cx}
                y1={cy}
                y2={HEIGHT - BOTTOM}
                stroke="var(--oc-accent)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )
          })}
      </svg>
      <div className="relative mt-1 h-[18px] text-[13px] text-[var(--oc-muted)]">
        {ticks.map(km => (
          <span
            key={km}
            className="absolute -translate-x-1/2 tabular-nums first:translate-x-0"
            style={{ left: `${(km / geometry.maxKm) * 100}%` }}
          >
            {km}
          </span>
        ))}
        <span className="absolute right-0 bg-[var(--oc-surface)] pl-1">km</span>
      </div>
    </div>
  )
}


function tickStep(distanceKm: number): number {
  if (distanceKm <= 12) return 2
  if (distanceKm <= 30) return 5
  if (distanceKm <= 80) return 10
  return 20
}
