/** Chrono de la séance guidée : le temps en grand dans un anneau qui se vide, orange sur les trois dernières secondes. */

import { RingGauge } from '../../../components/charts/RingGauge'

export function TimerRing({ left, total, text, calm = false, small = false }: {
  /** Secondes restantes, avec les fractions : l'anneau avance sans à-coups. */
  left: number
  total: number
  text: string
  /** Pause ou transition : anneau gris, l'effort garde la couleur. */
  calm?: boolean
  /** À côté d'un texte plutôt que seul au centre. */
  small?: boolean
}) {
  const ending = left > 0 && left <= 3
  const color = ending ? 'var(--oc-figure-hot)' : calm ? 'var(--oc-neutral-mark)' : 'var(--oc-accent)'
  return (
    <RingGauge
      value={total > 0 ? left / total : 0}
      size={small ? 116 : 152}
      stroke={small ? 9 : 11}
      sweep={360}
      color={color}
      track={calm ? 'var(--oc-border)' : 'var(--oc-surface-muted)'}
      className="oc-timer-ring relative mx-auto"
    >
      <p role="timer" className={`${small ? 'text-[34px]' : 'text-[46px]'} font-extrabold leading-none tracking-[-0.04em] tabular-nums ${calm ? 'text-[var(--oc-text-secondary)]' : ''}`}>{text}</p>
    </RingGauge>
  )
}
