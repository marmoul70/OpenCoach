/**
 * Notes du check-in en deux rangées de cases (une par jour) : plus la
 * note est haute, plus la case est foncée ; case vide = pas de réponse.
 * Deux rangées plutôt que deux courbes : des notes égales ne se cachent pas.
 */

import { Heart, Star } from 'lucide-react'
import { useState } from 'react'

import { dayTitle } from './dayTitle'
import type { FeelingLoad } from './feelingLoadApi'

// Opacité de la couleur selon la note 1 → 5 (la note 1 reste visible).
const SHADE = [0, 0.2, 0.38, 0.56, 0.78, 1]

const ROWS = [
  { key: 'energy', label: 'Énergie', Icon: Heart, color: '#f43f5e', iconClass: 'fill-rose-400 text-rose-400' },
  { key: 'wellness', label: 'Bien-être', Icon: Star, color: 'var(--oc-accent)', iconClass: 'fill-[var(--oc-accent)] text-[var(--oc-accent)]' },
] as const

export function RatingStrips({ data }: { data: FeelingLoad }) {
  const [hover, setHover] = useState<number | null>(null)
  const count = data.days.length
  const focused = hover === null ? null : data.days[hover]

  function pointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left) / box.width
    setHover(Math.max(0, Math.min(count - 1, Math.floor(share * count))))
  }

  return (
    <div className="mt-2">
      {/* Même largeur que le graphique de charge (colonne de 44 px à droite) : un jour = une colonne. */}
      <div className="flex gap-2">
        <div
          className="flex min-w-0 flex-1 flex-col gap-1.5"
          role="img"
          aria-label="Énergie et bien-être du check-in par jour"
          onPointerMove={pointer}
          onPointerDown={pointer}
          onPointerLeave={() => setHover(null)}
        >
          {ROWS.map(row => (
            <div key={row.key} className="grid h-6" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, gap: '2px' }}>
              {data.days.map((day, index) => {
                const value = day[row.key]
                return (
                  <span
                    key={day.day}
                    className={`rounded-[3px] ${value === null ? 'bg-[var(--oc-surface-muted)]' : ''} ${hover === index ? 'outline-2 outline-offset-1 outline-[var(--oc-text)]' : ''}`}
                    style={value === null ? undefined : { background: row.color, opacity: SHADE[value] }}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div className="flex w-[44px] shrink-0 flex-col gap-1.5">
          {ROWS.map(row => (
            <span key={row.key} className="flex h-6 items-center justify-end">
              <row.Icon className={`h-4 w-4 ${row.iconClass}`} aria-label={row.label} />
            </span>
          ))}
        </div>
      </div>
      <p className="mt-2 min-h-[20px] text-[13px] text-[var(--oc-text-secondary)]" aria-live="polite">
        {focused
          ? focused.energy === null
            ? `${dayTitle(focused.day)} : pas de check-in`
            : `${dayTitle(focused.day)} : énergie ${focused.energy}, bien-être ${focused.wellness}`
          : 'Plus la case est foncée, meilleure est la note (1 à 5). Touche une case pour le détail.'}
      </p>
    </div>
  )
}
