/**
 * Carte « Quoi de neuf » d'Aujourd'hui : ce qui a changé depuis la dernière
 * visite sur cet appareil. La croix la range ; « Tout voir » ouvre la
 * Documentation. Rien à la toute première visite.
 */

import { Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import { openPath } from '../widgets/openPath'
import { RELEASES } from './releases'
import { latestVersion, SEEN_KEY, unseenReleases } from './whatsNew'

const MAX_ITEMS = 3

function readSeen(): string | null {
  try { return window.localStorage.getItem(SEEN_KEY) } catch { return null }
}

function writeSeen(version: string | null): void {
  if (!version) return
  try { window.localStorage.setItem(SEEN_KEY, version) } catch { /* stockage indisponible : la carte reviendra */ }
}

export function WhatsNewCard() {
  const [unseen] = useState(() => unseenReleases(RELEASES, readSeen()))
  const [hidden, setHidden] = useState(false)

  // Première visite : on note la version actuelle sans rien montrer.
  useEffect(() => {
    if (readSeen() === null) writeSeen(latestVersion(RELEASES))
  }, [])

  if (hidden || unseen.length === 0) return null

  const items = unseen.flatMap(release => release.items).slice(0, MAX_ITEMS)
  const more = unseen.flatMap(release => release.items).length - items.length
  const close = () => {
    writeSeen(latestVersion(RELEASES))
    setHidden(true)
  }

  return (
    <section
      aria-label="Quoi de neuf"
      className="relative rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 pr-12"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Fermer « Quoi de neuf »"
        className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-[var(--oc-muted)] transition hover:bg-[var(--oc-surface-muted)]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--oc-accent)]">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        Quoi de neuf
      </p>
      <h2 className="mt-1 text-[17px] font-bold text-[var(--oc-text)]">
        {unseen.length === 1 ? unseen[0].title : `${unseen.length} nouveautés depuis ta dernière visite`}
      </h2>
      <ul className="mt-2 space-y-1.5">
        {items.map(item => (
          <li key={item} className="flex gap-2 text-[14px] leading-5 text-[var(--oc-text-secondary)]">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          close()
          openPath('/help?section=whats-new')
        }}
        className="oc-tap mt-3 text-[14px] font-semibold text-[var(--oc-accent)]"
      >
        {more > 0 ? `Tout voir (${more} de plus)` : 'Tout voir'}
      </button>
    </section>
  )
}
