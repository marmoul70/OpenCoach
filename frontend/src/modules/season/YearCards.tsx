/** Cartes du bilan : temps forts, régularité, heures, courses, mot du coach. */

import { ChevronRight } from 'lucide-react'

import { areaPath, smoothPath, type Point } from '../../components/charts/paths'
import { activityPath } from '../activities/activityRoute'
import { openRacePage } from '../races/raceRoute'
import { openPath } from '../widgets/openPath'
import { formatDay, formatHours, formatNumber, type SeasonRecord, type SeasonReview } from './seasonApi'
import { recordPath, streakPeriod, weekLevels } from './seasonMath'
import { ASIDE, CARD, TITLE } from './styles'

function RecordRelief({ values }: { values: number[] }) {
  const low = Math.min(...values)
  // Une sortie plate reste plate : 40 m d'écart au moins remplissent la hauteur.
  const span = Math.max(Math.max(...values) - low, 40)
  const points: Point[] = values.map((value, index) => [index / (values.length - 1) * 300, 46 - (value - low) / span * 42] as const)
  return (
    <svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true" className="mt-1.5 block h-11 w-full">
      <path d={areaPath(points, 50)} fill="var(--oc-accent-soft)" />
      <path d={smoothPath(points)} fill="none" stroke="var(--oc-accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function RecordCard({ record }: { record: SeasonRecord }) {
  const outing = recordPath(record)
  return (
    <button
      type="button"
      disabled={!outing}
      onClick={() => outing && openPath(activityPath(outing))}
      className="flex w-full min-w-0 flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-left transition enabled:hover:border-[var(--oc-border-strong)]"
    >
      <span className="block px-4 pb-1 pt-3.5 last:pb-3.5">
        <span className="block text-[13px] text-[var(--oc-muted)]">{record.label}</span>
        <span className="mt-0.5 block text-[26px] font-extrabold tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">{record.value}</span>
        <span className="mt-0.5 block break-words text-[13px] text-[var(--oc-muted)]">{record.name} · {formatDay(record.day)}</span>
      </span>
      {(record.profile?.length ?? 0) > 1 && <RecordRelief values={record.profile ?? []} />}
    </button>
  )
}

export function YearRecords({ records }: { records: SeasonRecord[] }) {
  if (records.length === 0) return null
  return (
    <section aria-label="Tes temps forts">
      <h2 className={TITLE}>Tes temps forts</h2>
      <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3 lg:gap-[18px]">
        {records.map(record => <RecordCard key={record.label} record={record} />)}
      </div>
    </section>
  )
}

const LEVELS = ['bg-[var(--oc-neutral-mark)] opacity-35', 'bg-[var(--oc-accent)] opacity-25', 'bg-[var(--oc-accent)] opacity-50', 'bg-[var(--oc-accent)] opacity-75', 'bg-[var(--oc-accent)]']

export function YearRegularity({ review }: { review: SeasonReview }) {
  const { longest_streak_weeks: streak, planned_sessions: planned } = review
  return (
    <section className={`${CARD} min-w-0`} aria-label="Régularité">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Régularité</h2>
        <p className={ASIDE}>{review.active_weeks} semaine{review.active_weeks > 1 ? 's' : ''} sur {review.elapsed_weeks}</p>
      </div>
      <div className="mt-3 grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1 lg:grid-cols-[repeat(27,minmax(0,1fr))]" role="img" aria-label={`Une case par semaine : ${review.active_weeks} semaines avec au moins une sortie sur ${review.elapsed_weeks}`}>
        {weekLevels(review.weeks).map((level, index) => {
          const week = review.weeks[index]
          return (
            <span
              key={week.monday}
              title={level === null ? undefined : `Semaine du ${formatDay(week.monday)} : ${formatNumber(week.distance_km ?? 0)} km`}
              className={`aspect-square rounded-[5px] ${level === null ? 'bg-[var(--oc-surface-muted)]' : LEVELS[level]}`}
            />
          )
        })}
      </div>
      <p className="mt-3 text-[15px] leading-[1.45] text-[var(--oc-text)]">
        {streak > 1
          ? <><b>{streak} semaines d’affilée</b> avec au moins une sortie, {streakPeriod(review.streak_start, review.streak_end, review.year)}.</>
          : 'Cours deux semaines de suite pour démarrer une série.'}
      </p>
      {planned > 0 && <p className="mt-1 text-[14px] text-[var(--oc-muted)]">{review.completed_sessions} séance{review.completed_sessions > 1 ? 's' : ''} du coach faite{review.completed_sessions > 1 ? 's' : ''} sur {planned}.</p>}
    </section>
  )
}

const SHARES = ['bg-[var(--oc-accent)]', 'bg-[var(--oc-accent)] opacity-70', 'bg-[var(--oc-accent)] opacity-45', 'bg-[var(--oc-accent)] opacity-25', 'bg-[var(--oc-neutral-mark)]', 'bg-[var(--oc-neutral-mark)] opacity-50']

export function YearHours({ sports }: { sports: SeasonReview['sports'] }) {
  const total = sports.reduce((sum, sport) => sum + sport.minutes, 0)
  if (total <= 0) return null
  return (
    <section className={`${CARD} min-w-0`} aria-label="Tes heures">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Tes heures</h2>
        <p className={ASIDE}>{formatNumber(total / 60)} h de sport</p>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-[22px] gap-0.5 overflow-hidden rounded-[8px]">
        {sports.map((sport, index) => <span key={sport.label} className={SHARES[index % SHARES.length]} style={{ flexGrow: sport.minutes, flexBasis: 3 }} />)}
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-[18px] gap-y-2.5">
        {sports.map((sport, index) => (
          <div key={sport.label} className="flex items-center gap-2 text-[14px]">
            <i aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${SHARES[index % SHARES.length]}`} />
            <dt className="min-w-0 flex-1 text-[var(--oc-text)]">{sport.label}</dt>
            <dd className="whitespace-nowrap font-bold tabular-nums text-[var(--oc-text)]">{sport.minutes < 60 ? `${sport.minutes} min` : `${formatNumber(sport.minutes / 60)} h`}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function YearRaces({ races }: { races: SeasonReview['races'] }) {
  return (
    <section className={`${CARD} min-w-0`} aria-label="Tes courses">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Tes courses</h2>
        {races.length > 0 && <p className={ASIDE}>{races.length} cette année-là</p>}
      </div>
      {races.length === 0 ? (
        <p className="mt-2 text-[15px] leading-[1.5] text-[var(--oc-text-secondary)]">
          Aucune course enregistrée. Tu en as couru une ? Ouvre la sortie dans Activités et touche « C’était une course » : elle apparaîtra ici.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-[var(--oc-border)]">
          {races.map(race => (
            <li key={race.id}>
              <button type="button" onClick={() => openRacePage(race.id)} className="flex w-full items-center gap-3 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[15px] font-semibold text-[var(--oc-text)]">{race.name}</span>
                  <span className="block text-[13px] text-[var(--oc-muted)]">
                    {[formatDay(race.day), race.distance_km ? `${formatNumber(race.distance_km)} km` : '', race.elevation_gain_m ? `${formatNumber(race.elevation_gain_m)} m D+` : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="whitespace-nowrap text-[15px] font-bold tabular-nums text-[var(--oc-text)]">
                  {race.status === 'abandoned' ? 'DNF' : race.time_minutes ? formatHours(race.time_minutes) : ''}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function YearAdvice({ review }: { review: SeasonReview }) {
  return (
    <section className={`${CARD} min-w-0`} aria-label="Le mot du coach">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Et en {review.year + 1} ?</h2>
        <p className={ASIDE}>le mot du coach</p>
      </div>
      <p className="mt-2.5 text-[16px] font-semibold leading-[1.45] text-[var(--oc-text)]">{review.coach_word}</p>
      <ul className="mt-1.5 divide-y divide-[var(--oc-border)]">
        {review.advice.map(item => (
          <li key={item.title} className="py-3 last:pb-0">
            <p className="text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</p>
            <p className="mt-0.5 text-[14px] leading-[1.5] text-[var(--oc-muted)]">{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
