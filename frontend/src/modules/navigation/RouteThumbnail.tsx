import type { Position } from './routeApi'

/** Forme du parcours, sans fond de carte. */
export function RouteThumbnail({ preview, size = 'h-16 w-16' }: { preview: Position[], size?: string }) {
  const squeeze = Math.cos((preview[0]?.[0] ?? 0) * Math.PI / 180)
  const points = preview.map(([latitude, longitude]) => [longitude * squeeze, -latitude])
  const xs = points.map(point => point[0])
  const ys = points.map(point => point[1])
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const width = Math.max(...xs) - left
  const height = Math.max(...ys) - top
  const scale = 48 / Math.max(width, height, 1e-6)
  const path = points
    .map(([x, y]) => `${(32 + (x - left - width / 2) * scale).toFixed(1)},${(32 + (y - top - height / 2) * scale).toFixed(1)}`)
    .join(' ')
  return (
    <svg viewBox="0 0 64 64" className={`${size} shrink-0 rounded-[10px] bg-[var(--oc-surface-muted)]`} aria-hidden="true">
      <polyline points={path} fill="none" stroke="var(--oc-accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}
