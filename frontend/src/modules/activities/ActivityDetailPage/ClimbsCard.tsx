import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { SidePanel } from '../../../components/ui/SidePanel'

import type { ActivityClimb } from '../../../core/activities'
import type { SegmentPassages } from '../../../core/activities/passagesApi'
import type { ActivityRef } from '../activityRoute'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { formatClock, formatPace } from '../ActivityStreams/format'

import { PassagesSummary } from './Passages'
import { CARD, CARD_TITLE } from './styles'

interface Props {
  climbs: ActivityClimb[]
  selected: DistanceRange | null
  onSelect: (range: DistanceRange | null) => void
  /** Tes autres passages sur chaque montée/descente (chargés à part). */
  passages?: SegmentPassages[]
  onOpenActivity?: (ref: ActivityRef) => void
}

function km(meters: number): string {
  return (meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

function grade(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

// Sur la page, les plus gros dénivelés ; la liste complète s'ouvre dans un panneau latéral.
const FIRST_SHOWN = 3

function ClimbRow({
  climb,
  active,
  ranking,
  onToggle,
  onOpenActivity,
}: {
  climb: ActivityClimb
  active: boolean
  ranking?: SegmentPassages
  onToggle: () => void
  onOpenActivity?: (ref: ActivityRef) => void
}) {
  const up = climb.kind === 'climb'
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onToggle}
        className={`w-full rounded-[8px] border p-3 text-left text-[13px] transition-colors ${active ? 'border-amber-400 bg-amber-400/10' : 'border-[var(--oc-border)] hover:border-amber-400/60'}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--oc-text)]">
            <Icon className={`h-4 w-4 ${up ? 'text-orange-500' : 'text-sky-500'}`} aria-hidden="true" />
            {up ? 'Montée' : 'Descente'} · {up ? '+' : '−'}{climb.elevation_m} m
          </span>
          <span className="tabular-nums text-[var(--oc-muted)]">km {km(climb.start_distance_m)} → {km(climb.end_distance_m)}</span>
        </div>
        <dl className="mt-2 grid grid-cols-4 gap-2 tabular-nums">
          <div><dt className="text-[13px] text-[var(--oc-muted-soft)]">Pente</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{grade(climb.grade_percent)}</dd></div>
          <div><dt className="text-[13px] text-[var(--oc-muted-soft)]">Temps</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{formatClock(climb.duration_seconds)}</dd></div>
          <div>
            <dt className="text-[13px] text-[var(--oc-muted-soft)]">{up ? 'Vit. asc.' : 'Allure'}</dt>
            <dd className="font-semibold text-[var(--oc-text-secondary)]">
              {up && climb.vertical_speed_m_per_hour != null ? `${climb.vertical_speed_m_per_hour} m/h` : formatPace(climb.pace_seconds_per_km)}
            </dd>
          </div>
          <div><dt className="text-[13px] text-[var(--oc-muted-soft)]">FC moy.</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{climb.average_heart_rate ?? '—'}</dd></div>
        </dl>
      </button>
      {ranking && onOpenActivity && <PassagesSummary ranking={ranking} onOpen={onOpenActivity} />}
    </li>
  )
}

/** Montées et descentes marquantes ; un clic surligne le tronçon. */
export function ClimbsCard({ climbs, selected, onSelect, passages = [], onOpenActivity }: Props) {
  const [panelOpen, setPanelOpen] = useState(false)
  if (climbs.length === 0) return null

  const ups = climbs.filter(climb => climb.kind === 'climb')
  const downs = climbs.filter(climb => climb.kind !== 'climb')
  const sum = (items: ActivityClimb[]) => items.reduce((total, climb) => total + climb.elevation_m, 0)
  const biggest = new Set(
    [...climbs].sort((left, right) => right.elevation_m - left.elevation_m).slice(0, FIRST_SHOWN),
  )
  const shown = climbs.filter(climb => biggest.has(climb))

  const isActive = (climb: ActivityClimb) =>
    selected?.startMeters === climb.start_distance_m && selected.endMeters === climb.end_distance_m
  const rankingOf = (climb: ActivityClimb) =>
    passages.find(item => item.kind === climb.kind && item.start_distance_m === climb.start_distance_m)
  const toggle = (climb: ActivityClimb) =>
    onSelect(isActive(climb) ? null : { startMeters: climb.start_distance_m, endMeters: climb.end_distance_m })

  return (
    <section className={CARD} aria-label="Montées et descentes">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={CARD_TITLE}>Montées et descentes</h2>
        {selected && (
          <button type="button" onClick={() => onSelect(null)} className="text-[13px] font-semibold text-[var(--oc-accent)]">
            Tout le parcours
          </button>
        )}
      </div>
      <p className="mt-1 text-[13px] text-[var(--oc-muted)]">
        {[
          ups.length > 0 ? `${ups.length} montée${ups.length > 1 ? 's' : ''} · +${sum(ups)} m` : null,
          downs.length > 0 ? `${downs.length} descente${downs.length > 1 ? 's' : ''} · −${sum(downs)} m` : null,
        ].filter(Boolean).join('  ·  ')}
        {climbs.length > FIRST_SHOWN ? '. Les plus marquantes :' : ''}
      </p>
      <ul className="mt-3 space-y-2">
        {shown.map(climb => (
          <ClimbRow
            key={`${climb.kind}-${climb.start_distance_m}`}
            climb={climb}
            active={isActive(climb)}
            ranking={rankingOf(climb)}
            onToggle={() => toggle(climb)}
            onOpenActivity={onOpenActivity}
          />
        ))}
      </ul>
      {climbs.length > FIRST_SHOWN && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
        >
          Voir les {climbs.length} montées et descentes
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {panelOpen && (
        <SidePanel open eyebrow="Sortie" title="Montées et descentes" onClose={() => setPanelOpen(false)}>
          <p className="mb-3 text-[13px] text-[var(--oc-muted)]">
            Dans l’ordre du parcours. Touche un tronçon pour le surligner sur la carte et les courbes.
          </p>
          <ul className="space-y-2">
            {climbs.map(climb => (
              <ClimbRow
                key={`${climb.kind}-${climb.start_distance_m}`}
                climb={climb}
                active={isActive(climb)}
                ranking={rankingOf(climb)}
                onToggle={() => {
                  const wasActive = isActive(climb)
                  toggle(climb)
                  // Tronçon choisi : on referme pour le voir sur la carte.
                  if (!wasActive) {
                    setPanelOpen(false)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }
                }}
                onOpenActivity={onOpenActivity}
              />
            ))}
          </ul>
        </SidePanel>
      )}
    </section>
  )
}
