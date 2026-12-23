/** Dessin d'un exercice : image fixe d'une position tenue, ou mouvement en boucle. */

import { useEffect, useState } from 'react'

import { drawingFor } from './drawings'
import { arrowPath, figureShapes, GROUND, motionAt } from './figure'

/** Une image toutes les 16 ms (60 par seconde) : un geste fluide. */
const FRAME_MS = 16
/** Position tenue : la zone qui travaille « respire » sur ce rythme. */
const HOLD_PULSE_S = 3

export function ExerciseDrawing({ name, className = '' }: { name: string; className?: string }) {
  const drawing = drawingFor(name)
  const moving = (drawing?.poses.length ?? 0) > 1
  const hasHot = (drawing?.hot?.length ?? 0) > 0
  const [seconds, setSeconds] = useState<number | null>(null)

  useEffect(() => {
    if ((!moving && !hasHot) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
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
  }, [moving, hasHot, name])

  if (!drawing) return null
  const motion = moving && seconds !== null ? motionAt(drawing.poses, seconds) : null
  const pose = motion?.pose ?? drawing.poses[drawing.poses.length - 1]
  // Zone qui travaille : plus vive vers la position d'effort ; sur une position tenue, une lente pulsation.
  const hotOpacity = seconds === null
    ? 1
    : motion
      ? 0.5 + 0.5 * motion.progress
      : 0.7 + 0.3 * Math.cos((2 * Math.PI * seconds) / HOLD_PULSE_S)
  // Flèche : bien visible pendant le geste qu'elle montre, discrète le reste du temps.
  const arrowOpacity = motion ? (motion.forward ? 1 : 0.35) : 1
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
        : shape.fill
          ? <path key={index} d={shape.d} fill={color(shape.color)} opacity={shape.opacity} />
          : <path key={index} d={shape.d} stroke={color(shape.color)} strokeWidth={shape.width} opacity={shape.hot ? hotOpacity : undefined} />))}
      {drawing.arrows?.map(arrow => (
        <path key={arrow.join()} d={arrowPath(arrow)} stroke={color('hot')} strokeWidth="3.5" opacity={arrowOpacity} />
      ))}
      {drawing.above && <text x="28" y={top + 18} fontSize="11" fill="var(--oc-muted)">Vu de dessus</text>}
    </svg>
  )
}
