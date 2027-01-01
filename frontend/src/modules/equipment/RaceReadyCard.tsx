/** Carte « Prochaine course » : le matériel conseillé déjà chez toi et ce qui manque. */

import { ChevronRight, Flag } from 'lucide-react'
import { useEffect } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { fetchRaceGear, type RaceGear } from '../../core/equipment/gearApi'
import { openRacePage } from '../races/raceRoute'
import { useRaces } from '../races/raceStore'
import { daysUntil, localToday, nextRace, raceReady } from './raceReady'
import { useRemembered } from '../../core/cache/remembered'

/** `night` : carte foncée de la page quand il n'y a pas de chaussures à montrer en tête. */
export function RaceReadyCard({ refreshKey, night = false }: { refreshKey: number, night?: boolean }) {
  const { races } = useRaces()
  const today = localToday()
  const race = nextRace(races, today)
  const [gear, setGear] = useRemembered<RaceGear | null>(`race-gear:${race?.id ?? ''}`, null)

  useEffect(() => {
    if (!race) return
    let active = true
    fetchRaceGear(race.id).then(result => { if (active) setGear(result) }).catch(() => { if (active) setGear(null) })
    return () => { active = false }
    // Relu quand le matériel change : un objet ajouté peut combler un manque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race?.id, refreshKey, setGear])

  if (!race || !gear) return null
  const summary = raceReady(gear)
  if (summary.needed === 0) return null
  const days = daysUntil(race.date, today)
  const c = night ? NIGHT : DAY

  return (
    <section aria-label="Matériel de ta prochaine course" className={`flex h-full flex-col ${c.card}`}>
      {night && <NightWatermark motif="contours" />}
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${c.badge}`}><Flag className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className={`text-[13px] ${c.muted}`}>Prochaine course · {days === 0 ? 'aujourd’hui' : `J-${days}`}</p>
          <h2 className={`line-clamp-2 break-words text-[17px] leading-snug font-bold ${c.text}`}>{race.name}</h2>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-[22px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] ${c.text}`}>
            {summary.ready}<span className={`text-[15px] font-semibold ${c.muted}`}> / {summary.needed}</span>
          </p>
          <p className={`text-[13px] ${c.muted}`}>déjà chez toi</p>
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {Array.from({ length: summary.needed }, (_, index) => (
          <i key={index} className={`flex-1 ${index < summary.ready ? c.filled : c.empty}`} />
        ))}
      </div>
      {summary.missing.length > 0 ? (
        <ul className="mt-2.5">
          {summary.missing.map(item => (
            <li key={item.label} className={`flex items-center gap-2.5 border-t py-2.5 text-[14px] first:border-t-0 ${c.line}`}>
              <span aria-hidden="true" className={`h-[22px] w-[22px] shrink-0 rounded-full border-[1.5px] border-dashed ${c.warnBorder}`} />
              <span className={`min-w-0 flex-1 ${c.text}`}>{item.label}</span>
              <span className={`text-[13px] font-semibold ${c.warn}`}>{item.mandatory ? 'souvent obligatoire' : 'conseillé'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`mt-3 text-[14px] ${c.muted}`}>Tu as tout le matériel conseillé.</p>
      )}
      <button
        type="button"
        onClick={() => openRacePage(race.id)}
        className={`mt-auto flex min-h-11 w-full items-center justify-between border-t pt-2.5 text-[14px] font-semibold ${c.line} ${c.link}`}
      >
        Voir le matériel de la course
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  )
}

const DAY = {
  card: 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4',
  badge: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  muted: 'text-[var(--oc-muted)]',
  text: 'text-[var(--oc-text)]',
  filled: 'bg-[var(--oc-accent)]',
  empty: 'bg-[var(--oc-surface-muted)]',
  line: 'border-[var(--oc-border)]',
  warn: 'text-[var(--oc-zone-4)]',
  warnBorder: 'border-[var(--oc-zone-4)]',
  link: 'text-[var(--oc-accent)]',
}

const NIGHT = {
  card: 'oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6',
  badge: 'bg-[rgba(169,188,255,0.18)] text-[var(--oc-night-accent)]',
  muted: 'text-[var(--oc-night-text-4)]',
  text: 'text-white',
  filled: 'bg-[var(--oc-night-accent)]',
  empty: 'bg-white/15',
  line: 'border-white/10',
  warn: 'text-[var(--oc-night-warm)]',
  warnBorder: 'border-[var(--oc-night-warm)]',
  link: 'text-[var(--oc-night-accent)]',
}
