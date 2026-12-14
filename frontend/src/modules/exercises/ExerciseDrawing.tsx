/** Dessin d'un exercice : image fixe d'une position tenue, ou mouvement en boucle. */

import { useEffect, useState } from 'react'

import { drawingFor } from './drawings'
import { arrowPath, figureShapes, GROUND, poseAt } from './figure'

const FRAME_MS = 33

export function ExerciseDrawing({ name, className = '' }: { name: string; className?: string }) {
  const drawing = drawingFor(name)
  const moving = (drawing?.poses.length ?? 0) > 1
  const [seconds, setSeconds] = useState<number | null>(null)

  useEffect(() => {
    if (!moving || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let last = 0
    const start = performance.now()
    const loop = (now: number) => {
      if (now - last >= FRAME_MS) {
        last = now
        setSeconds(Math.max(0, now - start) / 1000)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [moving, name])

  if (!drawing) return null
  const pose = moving && seconds !== null ? poseAt(drawing.poses, seconds) : drawing.poses[drawing.poses.length - 1]
  const top = drawing.tall ? -44 : -14
  const color = (value: string) => `var(--oc-figure-${value})`

  return (
    <svg
      viewBox={`0 ${top} 210 ${148 - top}`}
      role="img"
      aria-label={`Dessin : ${name}`}
      className={`block ${className}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawing.above
        ? <rect x="20" y={top + 2} width="170" height={144 - top} rx="10" fill={color('prop')} opacity="0.35" />
        : <path d={`M12 ${GROUND + 4}H198`} stroke={color('prop')} strokeWidth="2" />}
      {drawing.boxes?.map(([x, y, width, height]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={width} height={height} rx="2" fill={color('prop')} />
      ))}
      {drawing.cushion && (
        <rect x={drawing.cushion[0]} y={drawing.cushion[1]} width={drawing.cushion[2]} height={drawing.cushion[3]} rx="4" fill={color('shirt')} opacity="0.35" />
      )}
      {figureShapes(drawing, pose).map((shape, index) => (shape.circle
        ? <circle key={index} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={color(shape.color)} />
        : <path key={index} d={shape.d} stroke={color(shape.color)} strokeWidth={shape.width} />))}
      {drawing.arrows?.map(arrow => (
        <path key={arrow.join()} d={arrowPath(arrow)} stroke={color('hot')} strokeWidth="3.5" />
      ))}
      {drawing.above && <text x="28" y={top + 18} fontSize="11" fill="var(--oc-muted)">Vu de dessus</text>}
    </svg>
  )
}
