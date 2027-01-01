/** Dessin d'un exercice : image fixe d'une position tenue, ou mouvement en boucle. */

import { useEffect, useId, useRef, useState } from 'react'

import { drawingFor } from './drawings'
import { arrowHead, figureShapes, GROUND, motionAt, needsMat, topOf, type Shape } from './figure'

/** Une image toutes les 16 ms (60 par seconde) : un geste fluide ; une vignette se contente de 30. */
const FRAME_MS = 15
const FRAME_SMALL_MS = 32
/** Sous cette largeur (px), pas d'ombres ni de finitions : elles ne se voient pas. */
const SMALL = 90
/** Position tenue : la zone qui travaille et le buste « respirent » sur ce rythme. */
const HOLD_PULSE_S = 3.2

const color = (value: string) => `var(--oc-figure-${value})`

function ShapeView({ shape, strength = 1, tint }: { shape: Shape; strength?: number; tint?: string }) {
  const paint = color(tint ?? shape.color)
  const opacity = shape.hot ? (shape.opacity ?? 1) * strength : shape.opacity
  if (shape.circle) return <circle cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={paint} opacity={opacity} />
  if (shape.fill) return <path d={shape.d} fill={paint} opacity={opacity} />
  return <path d={shape.d} stroke={paint} strokeWidth={shape.width} opacity={opacity} />
}

export function ExerciseDrawing({ name, className = '' }: { name: string; className?: string }) {
  const drawing = drawingFor(name)
  const id = useId().replace(/:/g, '')
  const moving = (drawing?.poses.length ?? 0) > 1
  const [seconds, setSeconds] = useState<number | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  // Hors de l'écran (liste qui défile), le dessin ne s'anime pas.
  const [visible, setVisible] = useState(true)
  const [small, setSmall] = useState(false)

  useEffect(() => {
    const element = svg.current
    if (!element) return
    setSmall(element.clientWidth > 0 && element.clientWidth < SMALL)
    if (typeof IntersectionObserver === 'undefined') return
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
      if (now - last >= (small ? FRAME_SMALL_MS : FRAME_MS)) {
        last = now
        setSeconds(Math.max(0, now - start) / 1000)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [drawing, name, visible, small])

  if (!drawing) return null
  const motion = moving && seconds !== null ? motionAt(drawing.poses, seconds, drawing) : null
  const hold = !moving && seconds !== null ? Math.sin((2 * Math.PI * seconds) / HOLD_PULSE_S) : 0
  const pose = motion?.pose ?? drawing.poses[drawing.poses.length - 1]
  // Zone qui travaille : plus vive et plus gonflée vers la position d'effort ; tenue, une lente pulsation.
  const effort = seconds === null ? 1 : motion ? motion.progress : 0.6 + 0.4 * hold
  const strength = 0.45 + 0.55 * effort
  // Flèche : se trace pendant le geste qu'elle montre, discrète au retour.
  const arrowDraw = motion ? (motion.forward ? Math.min(1, 0.15 + motion.progress * 1.1) : 1) : 1
  const arrowOpacity = motion ? (motion.forward ? 1 : 0.3) : 1
  const top = topOf(drawing)
  // Position tenue : le buste monte et descend à peine, comme une respiration.
  const shapes = figureShapes(drawing, pose, { breath: 0.9 * hold, effort }).filter(shape => !small || !shape.detail)
  // Fantôme de la position d'effort, pour voir où va le geste.
  const ghost = moving && !small
    ? figureShapes(drawing, drawing.poses[drawing.poses.length - 1]).filter(shape => !shape.shadow && !shape.hot && !shape.detail)
    : []
  const mat = needsMat(drawing)

  return (
    <svg
      ref={svg}
      viewBox={`0 ${top} 210 ${150 - top}`}
      role="img"
      aria-label={`Dessin : ${name}`}
      className={`block ${className}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id={`${id}-spot`} cx="50%" cy="58%" r="52%">
          <stop offset="0%" stopColor="var(--oc-accent)" stopOpacity="0.13" />
          <stop offset="60%" stopColor="var(--oc-accent)" stopOpacity="0.05" />
          <stop offset="100%" stopColor="var(--oc-accent)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-floor`} x1="0" x2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={color('prop')} stopOpacity="0" />
          <stop offset="0.2" stopColor={color('prop')} />
          <stop offset="0.8" stopColor={color('prop')} />
          <stop offset="1" stopColor={color('prop')} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0" stopColor={color('shade')} stopOpacity="0.38" />
          <stop offset="0.6" stopColor={color('shade')} stopOpacity="0.16" />
          <stop offset="1" stopColor={color('shade')} stopOpacity="0" />
        </radialGradient>
        {drawing.arrows?.map(([x1, y1, x2, y2], index) => (
          <linearGradient key={index} id={`${id}-arrow${index}`} x1={x1} y1={y1} x2={x2} y2={y2} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={color('hot')} stopOpacity="0.05" />
            <stop offset="0.75" stopColor={color('hot')} />
          </linearGradient>
        ))}
      </defs>
      {!drawing.above && <rect x="0" y={top} width="210" height={150 - top} fill={`url(#${id}-spot)`} />}
      {drawing.above
        ? <rect x="20" y={top + 2} width="170" height={144 - top} rx="12" fill={color('mat')} opacity="0.55" />
        : drawing.mat
          ? <path d={`M27 ${drawing.mat}H183a4 4 0 0 1 4 3L200 142a3 3 0 0 1 -3 4H13a3 3 0 0 1 -3 -4L23 ${drawing.mat + 3}a4 4 0 0 1 4 -3z`} fill={color('mat')} />
          : mat
          ? <rect x="10" y={GROUND + 1} width="190" height="6" rx="3" fill={color('mat')} />
          : <rect x="6" y={GROUND + 3} width="198" height="2" rx="1" fill={`url(#${id}-floor)`} />}
      {drawing.boxes?.map(([x, y, width, height]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width={width} height={height} rx="2.5" fill={color('prop')} />
          {/* Dessus éclairé, côté dans l'ombre. */}
          <rect x={x} y={y} width={width} height={Math.min(3, height)} rx="1.5" fill={color('light')} opacity="0.35" />
          {width > 14 && <rect x={x + width - 5} y={y + 2} width="5" height={Math.max(0, height - 2)} rx="2" fill={color('shade')} opacity="0.1" />}
        </g>
      ))}
      {drawing.cushion && (
        <rect x={drawing.cushion[0]} y={drawing.cushion[1]} width={drawing.cushion[2]} height={drawing.cushion[3]} rx="4" fill={color('shirt')} opacity="0.35" />
      )}
      {ghost.length > 0 && (
        <g opacity={0.1 * (1 - (motion?.progress ?? 1)) ** 2} aria-hidden="true">
          {ghost.map((shape, index) => <ShapeView key={index} shape={shape} tint="short" />)}
        </g>
      )}
      {shapes.map((shape, index) => (shape.shadow
        ? <path key={index} d={shape.d} fill={`url(#${id}-shadow)`} opacity={shape.opacity} />
        : <ShapeView key={index} shape={shape} strength={strength} />))}
      {drawing.arrows?.map((arrow, index) => {
        const [x1, y1, x2, y2] = arrow
        const tip = [x1 + (x2 - x1) * arrowDraw, y1 + (y2 - y1) * arrowDraw] as const
        return (
          <g key={arrow.join()} opacity={arrowOpacity}>
            <path d={`M${x1} ${y1}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`} stroke={`url(#${id}-arrow${index})`} strokeWidth="4" />
            <path d={arrowHead([x1, y1, tip[0], tip[1]])} fill={color('hot')} stroke={color('hot')} strokeWidth="2" />
          </g>
        )
      })}
      {drawing.above && <text x="28" y="138" fontSize="11" fill="var(--oc-muted)">Vu de dessus</text>}
    </svg>
  )
}
