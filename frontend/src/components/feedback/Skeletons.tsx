/**
 * Squelettes de chargement : la forme de la page apparaît tout de suite (menu,
 * en-tête, cartes) avec un reflet qui passe, au lieu d'une barre sur une page vide.
 * - `TodaySkeleton` : les cartes d'Aujourd'hui, à leur place ;
 * - `PageSkeleton` : une page quelconque (titre et trois cartes) ;
 * - `AppShellSkeleton` : tout l'écran au démarrage (menu PC, en-tête et onglets du téléphone) ;
 * - briques pour le contenu d'une page qui charge ses données (`SkeletonBlocks` + `SkeletonHero`, `SkeletonCard`,
 *   `SkeletonList`, `SkeletonTiles`) : chaque page assemble celles qui ont sa forme, jamais une barre sur une page vide.
 * Sous « réduire les animations », le reflet s'arrête (`.oc-skeleton` dans `index.css`).
 */

import type { ReactNode } from 'react'

import type { Page } from '../../app/routes'

function Bone({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`oc-skeleton block rounded-[8px] ${className}`} />
}

function Card({ children, className = '' }: { children: ReactNode, className?: string }) {
  return (
    <div className={`rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 ${className}`}>
      {children}
    </div>
  )
}

/** Chargement d'un bloc (panneau, liste, carte) : quelques lignes au reflet, annoncées aux lecteurs d'écran. */
export function LoadingLines({ lines = 3, label = 'Chargement…', className = '' }: { lines?: number, label?: string, className?: string }) {
  const widths = ['w-3/4', 'w-full', 'w-5/6', 'w-2/3', 'w-11/12']
  return (
    <div role="status" className={`space-y-2.5 ${className}`}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <Bone key={index} className={`h-4 max-w-full ${widths[index % widths.length]}`} />
      ))}
    </div>
  )
}

/** Contenu d'une page qui charge ses données : les briques dessous, empilées comme les cartes de la page. */
export function SkeletonBlocks({ label = 'Chargement…', className = '', children }: { label?: string, className?: string, children: ReactNode }) {
  return (
    <div role="status" aria-label={label} className={`flex flex-col gap-3 lg:gap-5 ${className}`}>
      {children}
    </div>
  )
}

function NightBone({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`oc-skeleton oc-skeleton-night block rounded-[8px] ${className}`} />
}

/** La carte sombre en tête de page : petit titre, chiffre ou titre, puis un bloc (relief, courbe, tuiles). */
export function SkeletonHero({ block = 'h-20', className = '' }: { block?: string, className?: string }) {
  return (
    <div className={`oc-night-glow rounded-[18px] bg-[var(--oc-nav-bg)] p-5 ring-1 ring-white/5 lg:p-6 ${className}`}>
      <NightBone className="h-4 w-28" />
      <NightBone className="mt-3 h-9 w-48 max-w-full" />
      <NightBone className="mt-2 h-4 w-64 max-w-full" />
      {block && <NightBone className={`mt-5 w-full !rounded-[10px] ${block}`} />}
    </div>
  )
}

/** Une carte : titre puis quelques lignes. */
/** `block` : hauteur d'un bloc (graphique, jauge, grille) posé sous les lignes, par ex. `h-40`. */
export function SkeletonCard({ lines = 3, block = '', className = '' }: { lines?: number, block?: string, className?: string }) {
  const widths = ['w-full', 'w-5/6', 'w-2/3', 'w-11/12', 'w-3/4']
  return (
    <Card className={`space-y-3 ${className}`}>
      <Bone className="h-5 w-36" />
      {Array.from({ length: lines }, (_, index) => <Bone key={index} className={`h-4 max-w-full ${widths[index % widths.length]}`} />)}
      {block && <Bone className={`${block} w-full rounded-[10px]`} />}
    </Card>
  )
}

/** Une liste dans une carte : une pastille et deux lignes par élément. */
export function SkeletonList({ rows = 4, title = true, className = '' }: { rows?: number, title?: boolean, className?: string }) {
  return (
    <Card className={className}>
      {title && <Bone className="mb-4 h-5 w-32" />}
      <div className="divide-y divide-[var(--oc-border)]">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <Bone className="size-10 shrink-0 !rounded-[10px]" />
            <div className="min-w-0 flex-1 space-y-2">
              <Bone className={`h-4 max-w-full ${index % 2 ? 'w-40' : 'w-52'}`} />
              <Bone className="h-3.5 w-28 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

/** Des tuiles (chiffres, familles, cartes courtes). */
export function SkeletonTiles({ count = 4, className = 'grid-cols-2 lg:grid-cols-4', tile = 'h-24' }: { count?: number, className?: string, tile?: string }) {
  return (
    <div className={`grid gap-3 ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 ${tile}`}>
          <Bone className="h-3.5 w-16" />
          <Bone className="mt-3 h-6 w-20 max-w-full" />
        </div>
      ))}
    </div>
  )
}

/** Mêmes marges que la page Aujourd'hui (`TodayPage`). */
export function TodaySkeleton() {
  return (
    <div
      role="status"
      aria-label="Chargement d’Aujourd’hui"
      className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10"
    >
      <div className="mb-6 lg:mb-8">
        <Bone className="h-4 w-40" />
        <Bone className="mt-3 h-9 w-56 lg:h-11 lg:w-72" />
      </div>

      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-5">
        <div className="flex flex-col gap-3 lg:gap-5">
          {/* Forme du jour */}
          <Card>
            <div className="flex items-center gap-5">
              <Bone className="size-[108px] shrink-0 !rounded-full" />
              <div className="min-w-0 flex-1 space-y-3">
                <Bone className="h-4 w-24 max-w-full" />
                <Bone className="h-6 w-48 max-w-full" />
                <Bone className="h-4 w-56 max-w-full" />
              </div>
            </div>
            {/* Les mesures : 2 colonnes sur téléphone, une ligne sur PC */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {Array.from({ length: 4 }, (_, index) => (
                <Bone key={index} className="h-[104px] !rounded-[10px] sm:h-[104px]" />
              ))}
              <Bone className="col-span-2 h-[104px] !rounded-[12px] sm:col-span-1 sm:h-[116px]" />
            </div>
          </Card>
          {/* Séance du jour */}
          <Card className="space-y-3">
            <Bone className="h-4 w-28" />
            <Bone className="h-7 w-56 max-w-full" />
            <Bone className="h-2.5 w-full" />
            <Bone className="h-10 w-40 !rounded-full" />
          </Card>
          {/* La semaine */}
          <Card>
            <Bone className="h-4 w-32" />
            <div className="mt-4 grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }, (_, index) => (
                <div key={index} className="flex flex-col items-center gap-2">
                  <Bone className="h-3 w-6" />
                  <Bone className="h-10 w-full" />
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-3 lg:gap-5">
          {/* Le mot du coach */}
          <Card className="space-y-2">
            <Bone className="h-4 w-32" />
            <Bone className="mt-2 h-4 w-full" />
            <Bone className="h-4 w-5/6" />
            <Bone className="h-4 w-4/6" />
          </Card>
          {/* Prochaine course : carte nuit */}
          <div className="rounded-[14px] bg-[var(--oc-nav-bg)] p-5">
            <span aria-hidden="true" className="oc-skeleton oc-skeleton-night block h-4 w-28 rounded-[8px]" />
            <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-3 block h-7 w-48 max-w-full rounded-[8px]" />
            <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-4 block h-16 w-full rounded-[10px]" />
          </div>
          {/* Météo */}
          <Card className="flex items-center gap-4">
            <Bone className="size-12 shrink-0 !rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Bone className="h-4 w-24" />
              <Bone className="h-4 w-40 max-w-full" />
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

/** Une page quelconque : titre et trois cartes. */
export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Chargement de la page"
      className="mx-auto w-full max-w-[1380px] space-y-4 px-3 py-4 sm:px-5 lg:space-y-5 lg:py-[18px]"
    >
      <div>
        <Bone className="h-3.5 w-20" />
        <Bone className="mt-2 h-8 w-52" />
      </div>
      <div className="rounded-[14px] bg-[var(--oc-nav-bg)] p-5">
        <span aria-hidden="true" className="oc-skeleton oc-skeleton-night block h-4 w-32 rounded-[8px]" />
        <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-3 block h-10 w-40 rounded-[8px]" />
        <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-4 block h-20 w-full rounded-[10px]" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        {[0, 1].map(index => (
          <Card key={index} className="space-y-3">
            <Bone className="h-4 w-28" />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-4/5" />
            <Bone className="h-4 w-3/5" />
          </Card>
        ))}
      </div>
    </div>
  )
}

/** Tout l'écran au démarrage : menu, en-tête, onglets, puis la page. */
export function AppShellSkeleton({ page = 'dashboard' }: { page?: Page }) {
  return (
    <div className="min-h-[100dvh] bg-[var(--oc-page)] lg:pl-[var(--oc-sidebar-offset)]">
      {/* Menu latéral (PC) */}
      <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-[var(--oc-sidebar-offset)] flex-col gap-3 bg-[var(--oc-nav-bg)] p-4 lg:flex">
        <span className="oc-skeleton oc-skeleton-night block h-10 w-10 rounded-[12px]" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} className="oc-skeleton oc-skeleton-night block h-9 w-full rounded-[10px]" />
          ))}
        </div>
      </div>

      {/* En-tête (téléphone) */}
      <div aria-hidden="true" className="border-b border-[var(--oc-border)] pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Bone className="h-8 w-28" />
          <div className="flex gap-2">
            <Bone className="size-10 !rounded-full" />
            <Bone className="size-10 !rounded-full" />
            <Bone className="size-10 !rounded-full" />
          </div>
        </div>
      </div>

      {page === 'dashboard' ? <TodaySkeleton /> : <PageSkeleton />}

      {/* Onglets (téléphone) */}
      <div aria-hidden="true" className="fixed inset-x-0 bottom-0 px-2 pb-[max(6px,calc(env(safe-area-inset-bottom)-18px))] lg:hidden">
        <div className="mx-auto grid h-[66px] max-w-md grid-cols-5 items-center gap-3 rounded-[24px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4">
          {Array.from({ length: 5 }, (_, index) => (
            <Bone key={index} className="mx-auto size-7 !rounded-full" />
          ))}
        </div>
      </div>
    </div>
  )
}
