/** Dessin d'un exercice : image fixe d'une position tenue, ou mouvement en boucle. */

import { useEffect, useId, useRef, useState } from 'react'

import { drawingFor } from './drawings'
import { arrowPath, figureShapes, GROUND, motionAt, type Shape } from './figure'

/** Une image toutes les 16 ms (60 par seconde) : un geste fluide. */
const FRAME_MS = 16
/** Position tenue : la zone qui travaille et le buste « respirent » sur ce rythme. */
const HOLD_PULSE_S = 3.2

const color = (value: string) => `var(--oc-figure-${value})`

function ShapeView({ shape, hotOpacity, glow = false }: { shape: Shape; hotOpacity: number; glow?: boolean }) {
  if (shape.circle) return <circle cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={color(shape.color)} />
  if (shape.fill) return <path d={shape.d} fill={color(shape.color)} opacity={shape.opacity} />
  return (
    <>
      {/* Halo doux autour de la zone qui travaille. */}
      {glow && shape.hot && <path d={shape.d} stroke={color('hot')} strokeWidth={(shape.width ?? 7) + 7} opacity={0.22 * hotOpacity} />}
      <path d={shape.d} stroke={color(shape.color)} strokeWidth={shape.width} opacity={shape.hot ? hotOpacity : shape.opacity} />
    </>
  )
}

export function ExerciseDrawing({ name, className = '' }: { name: string; className?: string }) {
  const drawing = drawingFor(name)
  const id = useId().replace(/:/g, '')
  const moving = (drawing?.poses.length ?? 0) > 1
  const [seconds, setSeconds] = useState<number | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  // Hors de l'écran (liste qui défile), le dessin ne s'anime pas.
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const element = svg.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [drawing])

  useEffect(() => {
    if (!drawing || !visible || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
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
  }, [drawing, name, visible])

  if (!drawing) return null
  const motion = moving && seconds !== null ? motionAt(drawing.poses, seconds, drawing) : null
  const hold = !moving && seconds !== null ? Math.sin((2 * Math.PI * seconds) / HOLD_PULSE_S) : 0
  const pose = motion?.pose ?? drawing.poses[drawing.poses.length - 1]
  // Zone qui travaille : plus vive vers la position d'effort ; sur une position tenue, une lente pulsation.
  const hotOpacity = seconds === null ? 1 : motion ? 0.45 + 0.55 * motion.progress : 0.75 + 0.25 * hold
  // Flèche : se trace pendant le geste qu'elle montre, discrète au retour.
  const arrowDraw = motion ? (motion.forward ? Math.min(1, 0.15 + motion.progress * 1.1) : 1) : 1
  const arrowOpacity = motion ? (motion.forward ? 1 : 0.3) : 1
  const top = drawing.tall ? -44 : -14
  // Position tenue : le buste monte et descend à peine, comme une respiration.
  const shapes = figureShapes(drawing, pose, { breath: 0.9 * hold })
  // Fantôme de la position d'effort, pour voir où va le geste.
  const ghost = moving ? figureShapes(drawing, drawing.poses[drawing.poses.length - 1]).filter(shape => !shape.shadow && !shape.hot) : []

  return (
    <svg
      ref={svg}
      viewBox={`0 ${top} 210 ${148 - top}`}
      role="img"
      aria-label={`Dessin : ${name}`}
      className={`block ${className}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id={`${id}-spot`} cx="50%" cy="62%" r="55%">
          <stop offset="0%" stopColor="var(--oc-accent)" stopOpacity="0.09" />
          <stop offset="100%" stopColor="var(--oc-accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!drawing.above && <rect x="0" y={top} width="210" height={148 - top} fill={`url(#${id}-spot)`} />}
      {drawing.above
        ? <rect x="20" y={top + 2} width="170" height={144 - top} rx="10" fill={color('prop')} opacity="0.35" />
        : <path d={`M12 ${GROUND + 4}H198`} stroke={color('prop')} strokeWidth="2" />}
      {drawing.boxes?.map(([x, y, width, height]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={width} height={height} rx="2" fill={color('prop')} />
      ))}
      {drawing.cushion && (
        <rect x={drawing.cushion[0]} y={drawing.cushion[1]} width={drawing.cushion[2]} height={drawing.cushion[3]} rx="4" fill={color('shirt')} opacity="0.35" />
      )}
      {ghost.length > 0 && (
        <g opacity={0.16 * (1 - (motion?.progress ?? 1)) ** 2} aria-hidden="true">
          {ghost.map((shape, index) => (shape.circle
            ? <circle key={index} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={color('short')} />
            : shape.fill
              ? <path key={index} d={shape.d} fill={color('short')} />
              : <path key={index} d={shape.d} stroke={color('short')} strokeWidth={shape.width} />))}
        </g>
      )}
      {shapes.map((shape, index) => <ShapeView key={index} shape={shape} hotOpacity={hotOpacity} glow />)}
      {drawing.arrows?.map(arrow => (
        <path
          key={arrow.join()}
          d={arrowPath(arrow)}
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - arrowDraw}
          stroke={color('hot')}
          strokeWidth="3.5"
          opacity={arrowOpacity}
        />
      ))}
      {drawing.above && <text x="28" y={top + 18} fontSize="11" fill="var(--oc-muted)">Vu de dessus</text>}
    </svg>
  )
}
