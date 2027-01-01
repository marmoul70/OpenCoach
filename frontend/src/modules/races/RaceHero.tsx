/**
 * Carte nuit d'une course : compte à rebours (ou résultat), chiffres clés et
 * vrai profil du parcours en bas. Partagée par la liste et la page d'une course.
 */

import { useId, useMemo } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { areaPath, smoothPath } from '../../components/charts/paths'
import { clock } from './RaceDetails/raceTiles'
import { heroCount, heroFigures, profilePoints } from './raceHeroText'
import type { Race } from './types'
import { useRaceProfile } from './useRaceProfile'


const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function heroDate(race: Race): string {
  const text = DAY.format(new Date(`${race.date}T12:00:00`))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function RaceRelief({ values, className, tone = 'card' }: {
  values: number[]
  className: string
  tone?: 'night' | 'card'
}) {
  const id = useId()
  const points = useMemo(() => profilePoints(values, 1000, 100), [values])
  const night = tone === 'night'
  return (
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" className={`block w-full ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#5b83ff' : 'var(--oc-accent)'} stopOpacity={night ? 0.7 : 0.28} />
          <stop offset="1" stopColor={night ? '#5b83ff' : 'var(--oc-accent)'} stopOpacity={night ? 0.06 : 0.02} />
        </linearGradient>
      </defs>
      <path d={areaPath(points, 100)} fill={`url(#${id})`} />
      <path d={smoothPath(points)} fill="none" stroke={night ? '#ffffff' : 'var(--oc-accent)'} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function RaceHero({ race, heading: Heading = 'h1', onOpen, onAddStartTime }: {
  race: Race
  heading?: 'h1' | 'h2'
  /** Dans la liste : toute la carte ouvre la page de la course. */
  onOpen?: () => void
  /** Sur la page : heure de départ manquante, à compléter. */
  onAddStartTime?: () => void
}) {
  const profile = useRaceProfile(race.id)
  const { prefix, value } = heroCount(race)
  const start = race.startTime ? clock(race.startTime) : null

  return (
    <section
      aria-label={race.name}
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] text-white ring-1 ring-white/5"
    >
      {/* Parcours connu : son vrai relief, en bas de la carte, suffit. */}
      {!profile && <NightWatermark motif="contours" />}
      <div className="flex flex-col gap-4 p-5 lg:flex-row-reverse lg:items-start lg:justify-between lg:px-7 lg:pt-6">
        <div className="flex items-start justify-between gap-3 lg:flex-col-reverse lg:items-end lg:gap-4">
          <p className={`font-extrabold leading-[0.86] tracking-[-0.05em] tabular-nums ${prefix ? 'text-[76px] lg:text-[96px]' : 'text-[46px] lg:text-[60px]'}`}>
            {prefix && <span className="mr-1 text-[32px] tracking-normal text-[var(--oc-night-accent)] lg:text-[42px]">{prefix}</span>}
            {value}
          </p>
          <span className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold">
            {race.raceRole === 'time_trial' ? 'Chrono en solo' : race.priority === 'primary' ? 'Objectif principal' : race.raceRole === 'training' ? 'Entraînement' : race.raceRole === 'rehearsal' ? 'Répétition générale' : 'Préparation'}
          </span>
        </div>

        <div className="min-w-0">
          <Heading className="break-words text-[26px] font-extrabold leading-[1.1] tracking-[-0.035em] lg:text-[36px]">
            {onOpen
              ? <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 after:content-['']">{race.name}</button>
              : race.name}
          </Heading>
          <p className="mt-2 text-[14px] leading-[1.45] text-[var(--oc-night-text-3)] lg:text-[15px]">
            {[heroDate(race), start, race.location].filter(Boolean).join(' · ')}
          </p>
          {onAddStartTime && !start && (
            <button type="button" onClick={onAddStartTime} className="oc-tap relative mt-1 text-[14px] font-semibold text-[var(--oc-night-accent)] underline underline-offset-4">
              Ajouter l’heure de départ
            </button>
          )}
          <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-3 lg:gap-x-10">
            {heroFigures(race).map(([label, figure]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-[13px] text-[var(--oc-night-text-3)]">{label}</dt>
                <dd className="whitespace-nowrap text-[20px] font-extrabold tabular-nums tracking-[-0.03em] lg:text-[24px]">{figure}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {profile && <RaceRelief values={profile} tone="night" className="h-[84px] lg:-mt-8 lg:h-[118px]" />}
    </section>
  )
}
