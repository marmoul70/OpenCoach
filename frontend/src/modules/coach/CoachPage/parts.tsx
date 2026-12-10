/**
 * Briques de la page Coach (OpenCoach Allure) : cartes, anneau de l'état
 * du jour, voyants, lignes de raisonnement, trajectoire de la semaine et
 * pastilles d'état. Pas de carte sombre ni de boîte imbriquée.
 */

import type {
  ReactNode,
} from 'react'


import type {
  Tone,
} from './presentation'


const TONE_TEXT: Record<Tone, string> = {
  good: 'text-[var(--oc-accent)]',
  warning: 'text-[var(--oc-warning)]',
  critical: 'text-[var(--oc-danger)]',
  neutral: 'text-[var(--oc-muted)]',
}

const TONE_SOFT: Record<Tone, string> = {
  good: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  warning: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]',
  critical: 'bg-[var(--oc-danger-soft)] text-[var(--oc-danger)]',
  neutral: 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]',
}

const TONE_COLOR: Record<Tone, string> = {
  good: 'var(--oc-accent)',
  warning: 'var(--oc-warning)',
  critical: 'var(--oc-danger)',
  neutral: 'var(--oc-muted-soft)',
}


export function PageContainer({
  children,
}: {
  children: ReactNode
}) {
  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
      {children}
    </main>
  )
}


export function Card({
  title,
  kicker,
  aside,
  className = '',
  watermark,
  children,
}: {
  title?: string
  kicker?: ReactNode
  aside?: ReactNode
  className?: string
  /** Filigrane de la carte principale (CardWatermark). */
  watermark?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={`min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 sm:p-6 ${watermark ? 'oc-watermarked' : ''} ${className}`}
    >
      {watermark}
      {(title || kicker || aside) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {kicker && (
              <p className="text-[13px] font-medium text-[var(--oc-muted)]">{kicker}</p>
            )}
            {title && (
              <h2 className="text-[19px] font-extrabold tracking-[-0.025em] text-[var(--oc-text)]">
                {title}
              </h2>
            )}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}


export function Pill({
  tone,
  children,
}: {
  tone: Tone
  children: ReactNode
}) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TONE_SOFT[tone]}`}>
      {children}
    </span>
  )
}


/** Anneau de l'état du jour : score sur 100, couleur selon le ton. */
export function ScoreRing({
  score,
  tone,
}: {
  score: number
  tone: Tone
}) {
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const value = Math.max(0, Math.min(100, score))

  return (
    <div className="relative h-[104px] w-[104px] shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--oc-surface-muted)" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={TONE_COLOR[tone]}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[30px] font-extrabold tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">
        {Math.round(value)}
      </span>
    </div>
  )
}


/** Voyant : libellé à gauche, état coloré à droite. */
export function Indicator({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: Tone
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-[14px] text-[var(--oc-text-secondary)]">{label}</dt>
      <dd className={`flex items-center gap-2 text-[14px] font-semibold ${TONE_TEXT[tone]}`}>
        <span className="h-2 w-2 rounded-full" style={{ background: TONE_COLOR[tone] }} aria-hidden="true" />
        {value}
      </dd>
    </div>
  )
}


/** Une ligne du raisonnement du coach. */
export function ReasonRow({
  label,
  detail,
  tone,
}: {
  label: string
  detail: string
  tone: Tone
}) {
  return (
    <li className="flex gap-3 py-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${TONE_SOFT[tone]}`}
      >
        {tone === 'good' ? '✓' : '!'}
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">{label}</p>
        <p className="mt-0.5 text-[14px] leading-[1.55] text-[var(--oc-muted)]">{detail}</p>
      </div>
    </li>
  )
}


/** Chiffre clé : grande valeur, libellé et précision. */
export function Figure({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail?: string
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</dt>
      <dd className="text-[22px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{value}</dd>
      {detail && <dd className="text-[13px] text-[var(--oc-muted)]">{detail}</dd>}
    </div>
  )
}


/** Barre de la semaine : réalisé (plein), projeté (clair), repère de la cible. */
export function WeekTrajectory({
  actual,
  projected,
}: {
  actual: number
  projected: number
}) {
  const scale = Math.max(100, projected, actual) * 1.08
  const done = (Math.max(0, actual) / scale) * 100
  const planned = (Math.max(0, projected) / scale) * 100
  const target = (100 / scale) * 100

  return (
    <div className="mt-4">
      <div className="relative h-3 rounded-full bg-[var(--oc-surface-muted)]">
        <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--oc-accent-soft)] ring-1 ring-inset ring-[var(--oc-accent)]/25" style={{ width: `${planned}%` }} />
        <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--oc-accent)]" style={{ width: `${done}%` }} />
        <span className="absolute -top-1 -bottom-1 w-[2px] rounded-full bg-[var(--oc-text)]" style={{ left: `${target}%` }} aria-hidden="true" />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-muted)]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--oc-accent)]" />réalisé</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--oc-accent-soft)] ring-1 ring-[var(--oc-accent)]/30" />prévu d'ici dimanche</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-[2px] bg-[var(--oc-text)]" />cible</span>
      </div>
    </div>
  )
}
