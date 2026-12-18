/** Carte « Prochaine course » : le matériel conseillé déjà chez toi et ce qui manque. */

import { ChevronRight, Flag } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchRaceGear, type RaceGear } from '../../core/equipment/gearApi'
import { openRacePage } from '../races/raceRoute'
import { useRaces } from '../races/raceStore'
import { daysUntil, localToday, nextRace, raceReady } from './raceReady'

export function RaceReadyCard({ refreshKey }: { refreshKey: number }) {
  const { races } = useRaces()
  const today = localToday()
  const race = nextRace(races, today)
  const [gear, setGear] = useState<RaceGear | null>(null)

  useEffect(() => {
    if (!race) return
    let active = true
    fetchRaceGear(race.id).then(result => { if (active) setGear(result) }).catch(() => { if (active) setGear(null) })
    return () => { active = false }
    // Relu quand le matériel change : un objet ajouté peut combler un manque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race?.id, refreshKey])

  if (!race || !gear) return null
  const summary = raceReady(gear)
  if (summary.needed === 0) return null
  const days = daysUntil(race.date, today)

  return (
    <section aria-label="Matériel de ta prochaine course" className="flex h-full flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Flag className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-[var(--oc-muted)]">Prochaine course · {days === 0 ? 'aujourd’hui' : `J-${days}`}</p>
          <h2 className="line-clamp-2 break-words text-[16px] leading-snug font-bold text-[var(--oc-text)]">{race.name}</h2>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[22px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
            {summary.ready}<span className="text-[15px] font-semibold text-[var(--oc-muted)]"> / {summary.needed}</span>
          </p>
          <p className="text-[13px] text-[var(--oc-muted)]">déjà chez toi</p>
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {Array.from({ length: summary.needed }, (_, index) => (
          <i key={index} className={`flex-1 ${index < summary.ready ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)]'}`} />
        ))}
      </div>
      {summary.missing.length > 0 ? (
        <ul className="mt-2.5">
          {summary.missing.map(item => (
            <li key={item.label} className="flex items-center gap-2.5 border-t border-[var(--oc-border)] py-2.5 text-[14px] first:border-t-0">
              <span aria-hidden="true" className="h-[22px] w-[22px] shrink-0 rounded-full border-[1.5px] border-dashed border-[var(--oc-zone-4)]" />
              <span className="min-w-0 flex-1 text-[var(--oc-text)]">{item.label}</span>
              <span className="text-[13px] font-semibold text-[var(--oc-zone-4)]">{item.mandatory ? 'souvent obligatoire' : 'conseillé'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">Tu as tout le matériel conseillé.</p>
      )}
      <button
        type="button"
        onClick={() => openRacePage(race.id)}
        className="mt-auto flex min-h-11 w-full items-center justify-between border-t border-[var(--oc-border)] pt-2.5 text-[14px] font-semibold text-[var(--oc-accent)]"
      >
        Voir le matériel de la course
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  )
}
