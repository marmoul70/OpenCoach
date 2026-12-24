/**
 * Tuiles de la page d'une sortie : tours, meilleurs efforts, montées, même boucle
 * et bilan de la montre. Chacune ouvre son détail dans un panneau ; un tronçon
 * touché ferme le panneau et se voit surligné sur la carte et les courbes.
 */

import { ChevronRight, Footprints, ListOrdered, Mountain, Repeat, Watch, Zap, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { ActivityDetailResponse } from '../../../core/activities'
import type { ActivityPassages } from '../../../core/activities/passagesApi'
import type { ActivityRef } from '../activityRoute'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { LapRows } from '../ActivityStreams/ActivityStreamsSection'
import { useWatchLaps } from './useWatchLaps'

import type { ActivityEffort } from './activityMetrics'
import { BestEffortsCard } from './BestEffortsCard'
import { ClimbsCard } from './ClimbsCard'
import { PassagesList } from './Passages'
import { climbsSummary, effortsSummary, lapsSummary, routeSummary, type TileSummary } from './tiles'

type TileKey = 'laps' | 'efforts' | 'climbs' | 'route' | 'watch'

interface Tile extends TileSummary {
  key: TileKey
  label: string
  Icon: LucideIcon
}

function watchLines(effort: ActivityEffort, watchEffort: string | null): [string, string][] {
  return [
    ['Allure en mouvement', effort.movingPace],
    ['Effet aérobie', effort.aerobic],
    ['Effet anaérobie', effort.anaerobic],
    ['Objectif physiologique', effort.focus],
    ['Effort perçu', watchEffort],
  ].filter((line): line is [string, string] => Boolean(line[1]))
}

export function ActivityTiles({ detail, passages, effort, watchEffort, highlight, onHighlight, onNavigate }: {
  detail: ActivityDetailResponse
  passages: ActivityPassages | null
  effort: ActivityEffort
  watchEffort: string | null
  highlight: DistanceRange | null
  onHighlight: (range: DistanceRange | null) => void
  onNavigate: (ref: ActivityRef) => void
}) {
  const [open, setOpen] = useState<TileKey | null>(null)
  const close = () => setOpen(null)
  const watchLaps = useWatchLaps(detail)
  const fromWatch = !detail.detail?.available
  const laps = detail.detail?.available ? detail.detail.laps : watchLaps
  const climbs = detail.climbs ?? []
  const watch = watchLines(effort, watchEffort)
  const watchFirst = watch[0]

  const tiles: Tile[] = []
  const lapsTile = lapsSummary(laps)
  if (lapsTile) tiles.push({ key: 'laps', label: 'Tours', Icon: ListOrdered, ...lapsTile })
  const effortsTile = effortsSummary(detail.best_efforts)
  if (effortsTile) tiles.push({ key: 'efforts', label: 'Meilleurs efforts', Icon: Zap, ...effortsTile })
  const climbsTile = climbsSummary(climbs)
  if (climbsTile) tiles.push({ key: 'climbs', label: 'Montées et descentes', Icon: Mountain, ...climbsTile })
  const routeTile = routeSummary(passages?.route)
  if (routeTile) tiles.push({ key: 'route', label: 'Même boucle', Icon: Repeat, ...routeTile })
  if (watchFirst) {
    tiles.push({ key: 'watch', label: 'Bilan de la montre', Icon: Watch, value: watchFirst[1], note: watch.length > 1 ? `${watchFirst[0]} · ${watch.length - 1} autre${watch.length > 2 ? 's' : ''}` : watchFirst[0] })
  }
  if (tiles.length === 0) return null

  const titles: Record<TileKey, string> = {
    laps: 'Tours', efforts: 'Meilleurs efforts', climbs: 'Montées et descentes', route: 'Même boucle', watch: 'Bilan de la montre',
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
        {tiles.map(tile => (
          <button
            key={tile.key}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpen(tile.key)}
            className="min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3 text-left transition hover:border-[var(--oc-border-strong)]"
          >
            <span className="flex items-center justify-between">
              <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                <tile.Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            </span>
            <span className="mt-2 block text-[13px] text-[var(--oc-muted)]">{tile.label}</span>
            <span className="block break-words text-[17px] font-extrabold leading-tight tracking-[-0.03em] text-[var(--oc-text)]">{tile.value}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[var(--oc-muted)]">{tile.note}</span>
          </button>
        ))}
      </div>

      {open && (
        <PagePanel eyebrow="Ta sortie" title={titles[open]} onClose={close}>
          {open === 'laps' && (
            <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
              <LapRows laps={laps} />
              {fromWatch && <p className="mt-3 text-[13px] leading-5 text-[var(--oc-muted)]">Tours gardés par ta montre COROS : le détail seconde par seconde de cette sortie n’est plus disponible.</p>}
            </div>
          )}
          {open === 'efforts' && (
            <>
              <BestEffortsCard efforts={detail.best_efforts} selected={highlight} onSelect={onHighlight} onPicked={close} bare />
              <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Touche une distance pour la voir sur la carte et les courbes.</p>
            </>
          )}
          {open === 'climbs' && (
            <>
              <p className="mb-3 text-[13px] text-[var(--oc-muted)]">Dans l’ordre du parcours. Touche un tronçon pour le voir sur la carte et les courbes.</p>
              <ClimbsCard climbs={climbs} selected={highlight} onSelect={onHighlight} passages={passages?.segments} onOpenActivity={ref => { close(); onNavigate(ref) }} onPicked={close} bare />
            </>
          )}
          {open === 'route' && passages?.route && (
            <>
              <p className="mb-3 text-[13px] text-[var(--oc-muted)]">Tes sorties sur ce parcours, temps en mouvement.</p>
              <PassagesList ranking={passages.route} onOpen={ref => { close(); onNavigate(ref) }} />
            </>
          )}
          {open === 'watch' && (
            <dl className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4">
              {watch.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 py-3 text-[14px]">
                  <dt className="text-[var(--oc-muted)]">{label}</dt>
                  <dd className="text-right font-semibold text-[var(--oc-text)]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </PagePanel>
      )}
    </>
  )
}

/** Bandeau au-dessus de la carte quand un tronçon est surligné. */
export function HighlightBar({ highlight, onClear }: { highlight: DistanceRange | null, onClear: () => void }) {
  if (!highlight) return null
  const km = (meters: number) => (meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return (
    <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--oc-accent-soft)] px-3.5 py-2 text-[14px]">
      <span className="flex items-center gap-2 font-semibold text-[var(--oc-text)]">
        <Footprints className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        Tronçon surligné · km {km(highlight.startMeters)} → {km(highlight.endMeters)}
      </span>
      <button type="button" onClick={onClear} className="oc-tap shrink-0 text-[13px] font-semibold text-[var(--oc-accent)]">Tout le parcours</button>
    </div>
  )
}
