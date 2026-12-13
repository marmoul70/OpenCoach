/** Profil d'altitude ; le point survolé est repéré sur la carte. */

import { useMemo, useState } from 'react'

import type { ProfilePoint } from './routeGeometry'


const WIDTH = 600
const HEIGHT = 120

export function ElevationProfile({ profile, onHover }: {
  profile: ProfilePoint[]
  onHover: (point: ProfilePoint | null) => void
}) {
  const [hover, setHover] = useState<ProfilePoint | null>(null)
  const shape = useMemo(() => {
    const points = profile.filter((point): point is ProfilePoint & { elevation: number } => point.elevation !== null)
    if (points.length < 2) return null
    const heights = points.map(point => point.elevation)
    const low = heights.reduce((a, b) => Math.min(a, b))
    const high = heights.reduce((a, b) => Math.max(a, b))
    // Marge pour qu'un parcours plat ne paraisse pas montagneux.
    const span = Math.max(high - low, 60)
    const total = points[points.length - 1].km || 1
    const x = (km: number) => (km / total) * WIDTH
    const y = (height: number) => HEIGHT - 4 - ((height - low) / span) * (HEIGHT - 12)
    const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(point.km).toFixed(1)} ${y(point.elevation).toFixed(1)}`).join(' ')
    return { points, low, high, total, line, area: `${line} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z` }
  }, [profile])

  if (!shape) return null

  function pointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const km = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * shape!.total
    const next = shape!.points.find(point => point.km >= km) ?? shape!.points[shape!.points.length - 1]
    setHover(next)
    onHover(next)
  }

  function leave() {
    setHover(null)
    onHover(null)
  }

  return (
    <div>
      <div className="flex justify-between text-[13px] tabular-nums text-[var(--oc-muted)]">
        <span aria-live="polite">
          {hover ? `km ${hover.km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} · ${Math.round(hover.elevation ?? 0)} m` : 'Profil d’altitude'}
        </span>
        <span>{Math.round(shape.low)} – {Math.round(shape.high)} m</span>
      </div>
      <div className="relative mt-1 h-[110px] touch-none" onPointerMove={pointer} onPointerDown={pointer} onPointerLeave={leave} onPointerUp={event => { if (event.pointerType !== 'mouse') leave() }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={`Profil d’altitude, de ${Math.round(shape.low)} à ${Math.round(shape.high)} m`}>
          <path d={shape.area} fill="var(--oc-accent)" opacity={0.15} />
          <path d={shape.line} fill="none" stroke="var(--oc-accent)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {hover && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-[var(--oc-muted)]" style={{ left: `${(hover.km / shape.total) * 100}%` }} />}
      </div>
    </div>
  )
}
