/**
 * Carte commune : trois variantes, pas une de plus.
 *
 * - `main` : la carte phare d'une page (une seule par page), info clé en grand, un bouton plein.
 * - `standard` : la plupart des cartes, en-tête commun (petit titre + un lien discret à droite).
 * - `compact` : une ligne d'au moins 56 px (icône, info clé, détail, chevron).
 *
 * `tone="night"` garde les cartes nuit d'OpenCoach (jeton `--oc-nav-bg`). Pas d'ombre (jeton `--oc-shadow-card`),
 * une carte touchable ne change que sa bordure au survol (150 ms), jamais de carte dans une carte.
 * `onOpen` fait de toute la carte un bouton, nommé court par `openLabel` ; son contenu sert de description.
 */

import { AlertCircle, ChevronRight, type LucideIcon } from 'lucide-react'
import { createContext, useContext, useId, type ReactNode } from 'react'

export type CardVariant = 'main' | 'standard' | 'compact'
export type CardTone = 'surface' | 'night'

const SHAPE: Record<CardVariant, string> = {
  main: 'rounded-[18px] p-5 lg:p-6',
  standard: 'rounded-[14px] p-4 lg:p-5',
  compact: 'flex min-h-14 items-center gap-3 rounded-[14px] px-4 py-3',
}

const TONE: Record<CardTone, { base: string, hover: string }> = {
  // Bordure transparente sous l'anneau : le mode contraste élevé garde un contour.
  surface: {
    base: 'border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]',
    hover: 'hover:border-[var(--oc-border-strong)]',
  },
  night: {
    base: 'oc-night-glow border border-transparent bg-[var(--oc-nav-bg)] text-white ring-1 ring-white/5',
    hover: 'hover:ring-white/20',
  },
}

const ToneContext = createContext<CardTone>('surface')

/** Couleurs de texte selon le fond de la carte. */
export function useCardTone() {
  const tone = useContext(ToneContext)
  return tone === 'night'
    ? { tone, muted: 'text-white/70', soft: 'text-white/55', link: 'text-[var(--oc-night-accent)] hover:text-white', skeleton: 'oc-skeleton oc-skeleton-night' }
    : { tone, muted: 'text-[var(--oc-muted)]', soft: 'text-[var(--oc-muted-soft)]', link: 'text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]', skeleton: 'oc-skeleton' }
}

export function Card({
  variant = 'standard',
  tone = 'surface',
  ariaLabel,
  labelledBy,
  onOpen,
  openLabel,
  watermark,
  className = '',
  children,
}: {
  variant?: CardVariant
  tone?: CardTone
  ariaLabel?: string
  /** Identifiant du titre qui nomme la carte. */
  labelledBy?: string
  /** Toute la carte ouvre le détail. */
  onOpen?: () => void
  /** Nom court du bouton (« Ouvrir la météo ») ; le contenu est lu en description. */
  openLabel?: string
  /** Filigrane (CardWatermark, SportWatermark). */
  watermark?: ReactNode
  className?: string
  children: ReactNode
}) {
  const describedBy = useId()
  const look = [
    SHAPE[variant],
    TONE[tone].base,
    watermark ? 'oc-watermarked' : '',
    'min-w-0',
    className,
  ].join(' ')

  const body = (
    <ToneContext.Provider value={tone}>
      {watermark}
      {onOpen ? <span id={describedBy} className={variant === 'compact' ? 'contents' : 'block'}>{children}</span> : children}
    </ToneContext.Provider>
  )

  if (onOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={openLabel ?? ariaLabel}
        aria-describedby={openLabel || ariaLabel ? describedBy : undefined}
        className={`${look} w-full text-left transition-[border-color,box-shadow] duration-150 ease-out ${TONE[tone].hover}`}
      >
        {body}
      </button>
    )
  }

  return (
    <section aria-label={ariaLabel} aria-labelledby={labelledBy} className={look}>
      {body}
    </section>
  )
}


/** En-tête commun : petit titre à gauche, repère ou lien discret à droite. */
export function CardHeader({
  title,
  meta,
  action,
}: {
  title: ReactNode
  meta?: ReactNode
  action?: { label: string, onClick: () => void }
}) {
  const { muted } = useCardTone()
  return (
    <div className="flex min-h-6 items-center justify-between gap-3">
      <h2 className={`min-w-0 truncate text-[13px] font-semibold ${muted}`}>{title}</h2>
      {action ? <CardLink onClick={action.onClick}>{action.label}</CardLink>
        : meta ? <span className={`shrink-0 text-[13px] ${muted}`}>{meta}</span> : null}
    </div>
  )
}


/** Lien discret « Voir… » avec chevron : l'action secondaire d'une carte. */
export function CardLink({ children, onClick }: { children: ReactNode, onClick: () => void }) {
  const { link } = useCardTone()
  return (
    <button
      type="button"
      onClick={onClick}
      className={`oc-tap inline-flex shrink-0 items-center gap-0.5 text-[14px] font-semibold transition-colors duration-150 ${link}`}
    >
      {children}
      <ChevronRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
    </button>
  )
}


/** Le chevron d'une carte entièrement touchable. */
export function CardChevron() {
  const { soft } = useCardTone()
  return <ChevronRight aria-hidden="true" className={`h-5 w-5 shrink-0 ${soft}`} strokeWidth={2} />
}


/** Bouton plein : la seule action principale d'une carte `main`. */
export function CardPrimaryButton({ children, onClick }: { children: ReactNode, onClick: () => void }) {
  const { tone } = useCardTone()
  // Sur une carte foncée : bouton blanc, comme les autres cartes nuit.
  const colors = tone === 'night'
    ? 'bg-white text-[var(--oc-nav-bg)] hover:bg-[var(--oc-night-text-2)]'
    : 'bg-[var(--oc-accent-solid)] text-white hover:bg-[var(--oc-accent-solid-hover)]'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 text-[15px] font-semibold transition-[background-color,scale] duration-150 ease-out enabled:active:scale-[0.96] ${colors}`}
    >
      {children}
      <ChevronRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
    </button>
  )
}


/** Chargement : squelette à la forme de la carte (le reflet s'arrête sous « réduire les animations »). */
export function CardSkeleton({
  variant = 'standard',
  tone = 'surface',
  lines = ['w-24', 'w-48', 'w-full'],
  label,
}: {
  variant?: CardVariant
  tone?: CardTone
  /** Largeur de chaque ligne ; la deuxième est l'info clé, plus haute. */
  lines?: string[]
  label?: string
}) {
  const skeleton = tone === 'night' ? 'oc-skeleton oc-skeleton-night' : 'oc-skeleton'
  return (
    <Card variant={variant} tone={tone} ariaLabel={label}>
      <span className="sr-only">Chargement…</span>
      <span aria-hidden="true" className={variant === 'compact' ? 'flex flex-1 items-center gap-3' : 'block space-y-3'}>
        {lines.map((width, index) => (
          <span key={index} className={`${skeleton} block rounded-[8px] ${index === 1 ? 'h-7' : 'h-4'} max-w-full ${width}`} />
        ))}
      </span>
    </Card>
  )
}


/** Vide ou erreur : une phrase qui dit quoi faire, et le moyen de le faire. */
export function CardMessage({
  kind,
  title,
  text,
  icon: Icon,
  action,
}: {
  kind: 'empty' | 'error'
  title: string
  text?: string
  icon?: LucideIcon
  action?: { label: string, onClick: () => void }
}) {
  const { muted, tone } = useCardTone()
  const Shown = Icon ?? (kind === 'error' ? AlertCircle : undefined)
  return (
    <div className="mt-2 flex items-start gap-3" role={kind === 'error' ? 'status' : undefined}>
      {Shown && (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone === 'night' ? 'bg-white/10' : 'bg-[var(--oc-surface-muted)]'} ${kind === 'error' ? 'text-[var(--oc-zone-4)]' : muted}`}>
          <Shown aria-hidden="true" className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-bold leading-snug tracking-[-0.01em]">{title}</p>
        {text && <p className={`mt-0.5 text-[14px] leading-snug ${muted}`}>{text}</p>}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="
              mt-3 inline-flex min-h-10 items-center rounded-full border border-[var(--oc-border-strong)] px-4
              text-[14px] font-semibold text-[var(--oc-text)]
              transition-[background-color,scale] duration-150 ease-out
              hover:bg-[var(--oc-surface-hover)] enabled:active:scale-[0.96]
            "
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  )
}
