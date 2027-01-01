/** Carte nuit de la prochaine course : bilan par heure, frise des prises, ce qu'il faut emporter. */

import { ChevronRight, Droplet, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { SidePanel } from '../../components/ui/SidePanel'
import { daysUntil, localToday } from '../equipment/raceReady'
import type { RaceFuel, RaceIntake } from '../races/racePlanApi'
import { clock } from '../races/RaceDetails/raceTiles'
import { openRacePage } from '../races/raceRoute'
import type { Race } from '../races/types'
import { clockOf, DEFAULT_GOALS, hourTicks, lanes, packing } from './fuelPlan'
import { KIND_ICONS } from './kindIcons'


function markLook(intake: RaceIntake): { bg: string, fg: string, Icon: typeof Droplet } {
  if (intake.caffeine) return { bg: '#ffcf8a', fg: '#141a2b', Icon: Zap }
  if (intake.kind === 'compote' || intake.kind === 'bar') return { bg: '#c9d6ff', fg: '#141a2b', Icon: KIND_ICONS[intake.kind] }
  return { bg: '#5b83ff', fg: '#ffffff', Icon: Droplet }
}

function Figure({ label, value, unit, note, warn = false }: { label: string, value: string, unit: string, note: string, warn?: boolean }) {
  return (
    <div className="min-w-0 flex-1 rounded-[12px] bg-white/[0.07] px-3 py-2.5">
      <p className="text-[13px] text-[var(--oc-night-text-3)]">{label}</p>
      <p className="whitespace-nowrap text-[22px] font-extrabold leading-tight tracking-[-0.03em] tabular-nums">
        {value}<span className="text-[13px] font-semibold tracking-normal text-[var(--oc-night-accent)]"> {unit}</span>
      </p>
      <p className={`text-[13px] ${warn ? 'font-semibold text-[var(--oc-night-warm)]' : 'text-[var(--oc-night-text-3)]'}`}>{note}</p>
    </div>
  )
}

function Timeline({ fuel }: { fuel: RaceFuel }) {
  const minutes = fuel.minutes ?? 0
  const rows = lanes(fuel)
  // Beaucoup de prises (long trail) : de simples points, sans icône.
  const dense = rows.some(row => row.marks.length > 12)
  const size = dense ? 14 : 26
  const kinds = new Set<string>((fuel.schedule ?? []).map(intake => (intake.caffeine ? 'caffeine' : intake.kind === 'compote' || intake.kind === 'bar' ? intake.kind : 'gel')))
  const legend: [string, string, string][] = [
    ['gel', '#5b83ff', 'Gel'], ['caffeine', '#ffcf8a', 'Gel caféiné'], ['compote', '#c9d6ff', 'Compote'], ['bar', '#c9d6ff', 'Barre'],
  ]
  return (
    <div className="mt-2">
      <div className="relative mx-[13px]" style={{ height: rows.length * 30 + 30 }}>
        {rows.map((row, rowIndex) => (
          <div key={row.key} className="absolute inset-x-0" style={{ top: rowIndex * 30 }}>
            <div className="absolute inset-x-0 top-[12px] h-0.5 rounded-full bg-white/[0.16]" />
            {rowIndex === 0 && (fuel.drink_minutes ?? []).map(minute => (
              <i key={`d${minute}`} aria-hidden="true" className="absolute top-[8px] h-2.5 w-0.5 bg-white/50" style={{ left: `${(minute / minutes) * 100}%` }} />
            ))}
            {row.marks.map(mark => {
              const { bg, fg, Icon } = markLook(mark)
              return (
                <span
                  key={`${mark.minute}-${mark.name}`}
                  role="img"
                  aria-label={`${clockOf(mark.minute)} : ${mark.name}`}
                  title={`${clockOf(mark.minute)} · ${mark.name}`}
                  className="absolute flex items-center justify-center rounded-full"
                  style={{ left: `calc(${mark.left}% - ${size / 2}px)`, top: 13 - size / 2, width: size, height: size, background: bg, color: fg, boxShadow: '0 0 0 2px #141a2b' }}
                >
                  {!dense && <Icon className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />}
                </span>
              )
            })}
          </div>
        ))}
        {hourTicks(minutes).map(tick => (
          <span
            key={tick.label}
            className="absolute whitespace-nowrap text-[13px] text-[var(--oc-night-text-4)]"
            style={{ left: `${tick.left}%`, top: rows.length * 30 + 8, transform: tick.left > 96 ? 'translateX(-100%)' : 'translateX(-50%)' }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-[var(--oc-night-text-3)]">
        {legend.filter(([key]) => kinds.has(key)).map(([key, color, label]) => (
          <span key={key} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>
        ))}
        {(fuel.drink_minutes ?? []).length > 0 && <span className="flex items-center gap-1.5"><i className="h-2.5 w-0.5 bg-white/60" />Flasque de boisson</span>}
      </div>
    </div>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[13px] font-semibold text-[var(--oc-night-text-3)]">{children}</p>
}

export function RaceFuelHero({ race, fuel, details }: { race: Race, fuel: RaceFuel | null | undefined, details: string[] }) {
  const [open, setOpen] = useState(false)
  const days = daysUntil(race.date, localToday())
  const detailed = fuel?.schedule?.length ? fuel : null
  const hours = (fuel?.minutes ?? 0) / 60
  const fluids = fuel?.fluids_per_hour_ml ?? DEFAULT_GOALS.fluids
  const sodiumShort = detailed && detailed.sodium_per_hour != null && detailed.sodium_target != null
    && detailed.sodium_target - detailed.sodium_per_hour >= 150

  return (
    <section
      aria-label="Ravitaillement de ta prochaine course"
      className="oc-night-glow oc-watermarked h-full rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6"
    >
      <NightWatermark motif="drop" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-night-text-3)]">
            Prochaine course · {days === 0 ? 'aujourd’hui' : `J-${days}`}{race.startTime ? ` · ${clock(race.startTime)}` : ''}
          </p>
          <h2 className="mt-0.5 break-words text-[21px] font-extrabold tracking-[-0.03em] lg:text-[24px]">{race.name}</h2>
        </div>
        <button type="button" onClick={() => openRacePage(race.id)} className="oc-tap flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-[var(--oc-night-accent)] hover:text-white">
          La course<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {fuel === undefined && (
        <div role="status" aria-label="Calcul des quantités" className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {[0, 1, 2].map(index => <span key={index} className="oc-skeleton oc-skeleton-night block h-[72px] rounded-[12px]" />)}
          </div>
          <span aria-hidden="true" className="oc-skeleton oc-skeleton-night block h-16 w-full rounded-[12px]" />
        </div>
      )}
      {fuel === null && <p className="mt-4 text-[14px] text-[var(--oc-night-text-3)]">Course trop courte pour un plan d’alimentation : de l’eau suffit.</p>}

      {fuel && (
        <div className="mt-3.5 flex gap-2">
          <Figure
            label="Glucides"
            value={String(fuel.carbs_min_per_hour === fuel.carbs_max_per_hour ? fuel.carbs_min_per_hour : `${fuel.carbs_min_per_hour}–${fuel.carbs_max_per_hour}`)}
            unit="g/h"
            note={detailed?.carbs_target ? `objectif ${detailed.carbs_target}` : 'à viser'}
          />
          <Figure label="Eau" value={String(fluids)} unit="ml/h" note={hours > 0 ? `${(Math.round(fluids * hours / 100) / 10).toLocaleString('fr-FR')} L` : 'à boire'} />
          {detailed?.sodium_per_hour != null && (
            <Figure
              label="Sodium"
              value={String(detailed.sodium_per_hour)}
              unit="mg/h"
              note={`objectif ${detailed.sodium_target}`}
              warn={Boolean(sodiumShort)}
            />
          )}
        </div>
      )}

      {detailed && (
        <>
          <Label>Tes prises, heure par heure</Label>
          <Timeline fuel={detailed} />
          <Label>À emporter</Label>
          <ul className="mt-2 flex flex-wrap gap-2">
            {packing(detailed).map(item => {
              const Icon = KIND_ICONS[item.kind] ?? Droplet
              return (
                <li key={item.key} className="flex min-w-0 items-center gap-2 rounded-[12px] bg-white/10 py-2 pl-2 pr-3">
                  <span aria-hidden="true" className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] bg-white/[0.12]"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="block text-[14px]"><b className="text-[16px]">{item.label.split(' ')[0]}</b> {item.label.split(' ').slice(1).join(' ')}{item.spare ? ' (dont 1 de secours)' : ''}</span>
                    <span className="block truncate text-[13px] text-[var(--oc-night-text-3)]">{item.name}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {fuel && !detailed && (
        <p className="mt-4 text-[14px] text-[var(--oc-night-text-3)]">Ajoute tes produits de course : le coach calcule les quantités et l’heure de chaque prise.</p>
      )}

      {details.length > 0 && (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 flex min-h-11 items-center gap-1 text-[14px] font-semibold text-[var(--oc-night-accent)] hover:text-white">
          Le détail du plan<ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {open && (
        <SidePanel open eyebrow={race.name} title="Ton plan d’alimentation" onClose={() => setOpen(false)}>
          <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-[var(--oc-text-secondary)]">
            {details.map(item => <li key={item}>{item}</li>)}
          </ul>
          {detailed && (
            <ol className="mt-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4">
              {(detailed.schedule ?? []).map(intake => (
                <li key={`${intake.minute}-${intake.name}`} className="flex gap-3 border-t border-[var(--oc-border)] py-2.5 text-[14px] first:border-t-0">
                  <span className="w-12 shrink-0 font-bold tabular-nums text-[var(--oc-accent)]">{clockOf(intake.minute)}</span>
                  <span className="text-[var(--oc-text)]">{intake.name}{intake.caffeine ? ' (caféine)' : ''}</span>
                </li>
              ))}
            </ol>
          )}
        </SidePanel>
      )}
    </section>
  )
}
