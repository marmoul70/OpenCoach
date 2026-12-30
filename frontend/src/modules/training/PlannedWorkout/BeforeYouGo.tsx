/** « Avant de partir » : ravitaillement, chaussures, météo et terrain, en quatre cases. */

import { CloudSun, Droplet, Footprints, Mountain } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { openRouteSuggestion, openSlopeFinder } from '../../navigation/navigationRoute'
import type { SessionBriefTile } from '../sessionGuidanceApi'

const ICONS = { nutrition: Droplet, equipment: Footprints, weather: CloudSun, terrain: Mountain }

export function BeforeYouGo({ tiles, routeSessionId, slopeSessionId = null }: {
  tiles: SessionBriefTile[]
  /** Séance de course dehors : le terrain propose un parcours. */
  routeSessionId: string | null
  /** Séance de côte : le terrain mène d'abord à « Trouver une pente ». */
  slopeSessionId?: string | null
}) {
  const [open, setOpen] = useState<SessionBriefTile | null>(null)
  if (tiles.length === 0) return null

  return (
    <section aria-label="Avant de partir" className="mt-5">
      <h3 className="mb-2.5 text-[15px] font-bold text-[var(--oc-text)]">Avant de partir</h3>
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {tiles.map(tile => {
          const Icon = ICONS[tile.category as keyof typeof ICONS] ?? Mountain
          return (
            <button
              key={tile.category}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(tile)}
              className="flex min-w-0 items-start gap-2 rounded-[14px] bg-[var(--oc-surface-muted)] px-3 py-3 text-left transition hover:bg-[var(--oc-surface-hover)]"
            >
              <Icon className="mt-px h-[18px] w-[18px] shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
              <span className="min-w-0">
                <strong className="block text-[14px] leading-tight text-[var(--oc-text)] [overflow-wrap:anywhere]">{tile.title}</strong>
                <span className="mt-0.5 block text-[13px] leading-[1.35] text-[var(--oc-muted)]">{tile.detail}</span>
              </span>
            </button>
          )
        })}
      </div>
      {open && (
        <PagePanel eyebrow="Avant de partir" title={open.title} onClose={() => setOpen(null)}>
          <div className="p-1 pb-6">
            <p className="whitespace-pre-line text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">{open.text}</p>
            {open.category === 'terrain' && slopeSessionId && (
              <button
                type="button"
                onClick={() => openSlopeFinder(slopeSessionId)}
                className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white"
              >
                Trouver une pente
              </button>
            )}
            {open.category === 'terrain' && routeSessionId && !slopeSessionId && (
              <button
                type="button"
                onClick={() => openRouteSuggestion(routeSessionId)}
                className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white"
              >
                Proposer un parcours
              </button>
            )}
          </div>
        </PagePanel>
      )}
    </section>
  )
}
