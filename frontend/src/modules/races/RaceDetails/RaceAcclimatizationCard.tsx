/**
 * S'habituer à la chaleur (dernier mois, météo prévue ou habituelle), à l'altitude du parcours et à l'horaire
 * de départ (nuit, départ matinal, heures chaudes : essais sur les sorties longues prévues).
 * Une ligne par sujet ; le « comment faire » s'ouvre dans un panneau. Rien n'est changé au programme.
 */

import { ChevronRight, Moon, MountainSnow, Sun, Sunrise, ThermometerSun, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { fetchRaceAcclimatization, type RaceAcclimatizationItem } from '../raceMealsApi'
import { useRemembered } from '../../../core/cache/remembered'

const ICONS: Record<string, LucideIcon> = {
  heat: ThermometerSun,
  altitude: MountainSnow,
  night: Moon,
  early: Sunrise,
  midday: Sun,
}

const STATUS: Record<string, string> = {
  upcoming: 'À venir',
  active: 'En cours',
  late: 'Derniers jours',
}

export function RaceAcclimatizationCard({ raceId, raceName }: { raceId: string, raceName: string }) {
  const [items, setItems] = useRemembered<RaceAcclimatizationItem[]>(`race-acclimatization:${raceId}`, [])
  const [open, setOpen] = useState<RaceAcclimatizationItem | null>(null)

  useEffect(() => {
    let active = true
    fetchRaceAcclimatization(raceId).then(value => { if (active) setItems(value) }).catch(() => undefined)
    return () => { active = false }
  }, [raceId, setItems])
  if (!items.length) return null

  return (
    <section aria-label="Chaleur, altitude et horaire" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2">
      <ul className="divide-y divide-[var(--oc-border)]">
        {items.map(item => {
          const Icon = ICONS[item.kind] ?? MountainSnow
          return (
            <li key={item.kind}>
              <button
                type="button"
                onClick={() => setOpen(item)}
                aria-haspopup="dialog"
                className="flex w-full items-center gap-3 rounded-[10px] p-2.5 text-left transition hover:bg-[var(--oc-surface-muted)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-bold text-[var(--oc-text)]">{item.title}</span>
                    {item.status && (
                      <span className="rounded-full bg-[var(--oc-surface-muted)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-text-secondary)]">{STATUS[item.status]}</span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-[var(--oc-text-secondary)]">{item.summary}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      {open && (
        <PagePanel eyebrow={raceName} title={open.title} onClose={() => setOpen(null)}>
          <p className="text-[15px] text-[var(--oc-text)]">{open.summary}</p>
          <ul className="mt-4 space-y-2.5">
            {open.lines.map(line => (
              <li key={line} className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3 text-[14px] text-[var(--oc-text)]">{line}</li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-[var(--oc-muted)]">Des conseils seulement : ton programme ne change pas.</p>
        </PagePanel>
      )}
    </section>
  )
}
