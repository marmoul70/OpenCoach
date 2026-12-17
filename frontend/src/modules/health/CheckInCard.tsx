/** Ressenti du jour dans Forme : le visage, les deux notes et les 7 derniers jours. */

import { Heart, Pencil, Star } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { MoodFace } from '../../components/ui/MoodFace'
import {
  checkInCoachNote,
  checkInStatus,
  fetchCheckInHistory,
  fetchTodayCheckIn,
  moodOf,
  weekComparison,
  type CheckInHistoryDay,
  type DailyCheckInState,
} from '../../core/checkin'

const CARD = 'flex h-full flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5'
const TITLE = 'text-[14px] font-semibold text-[var(--oc-muted)]'
const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })
const LONG_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })

export function CheckInCard({ onOpen }: { onOpen: () => void }) {
  const [state, setState] = useState<DailyCheckInState | null>(null)
  const [days, setDays] = useState<CheckInHistoryDay[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const [today, history] = await Promise.all([
      fetchTodayCheckIn().catch(() => null),
      fetchCheckInHistory(7).catch(() => []),
    ])
    setState(today)
    setDays(history)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
    window.addEventListener('opencoach:daily-checkin-updated', load)
    return () => window.removeEventListener('opencoach:daily-checkin-updated', load)
  }, [load])

  const checkin = state?.checkin
  const mood = checkin ? moodOf(checkin) : null

  if (loading) {
    return (
      <section aria-label="Ressenti du jour" className={`${CARD} min-h-[300px]`}>
        <h2 className={TITLE}>Ressenti du jour</h2>
      </section>
    )
  }

  if (!checkin || !mood) {
    return (
      <section aria-label="Ressenti du jour" className={CARD}>
        <h2 className={TITLE}>Ressenti du jour</h2>
        <p className="mt-3 text-[25px] font-extrabold leading-tight tracking-[-0.035em] text-[var(--oc-text)]">Comment tu te sens ?</p>
        <p className="mt-1.5 text-[14px] text-[var(--oc-muted)]">Si ça ne va pas, tu pourras changer ta séance.</p>
        <button type="button" onClick={onOpen} className="group mt-auto block w-full pt-5">
          <span className="mx-auto grid max-w-[380px] grid-cols-5">
            {[1, 2, 3, 4, 5].map(score => (
              <MoodFace key={score} score={score} tone="empty" className="mx-auto h-12 w-12" />
            ))}
          </span>
          <span className="mt-5 flex min-h-12 items-center justify-center rounded-full bg-[var(--oc-accent)] px-5 text-[15px] font-bold text-white transition group-hover:bg-[var(--oc-accent-hover)]">
            Noter mon ressenti
          </span>
        </button>
      </section>
    )
  }

  const status = checkInStatus(state)
  // Une décision, une maladie ou une indisponibilité passent avant la comparaison.
  const note = checkInCoachNote(state)
  const sentence = state.adaptation || checkin.illness || checkin.unavailable ? note : weekComparison(days) ?? note
  const halo = mood.watch ? 'rgba(240,123,43,0.14)' : 'color-mix(in srgb, var(--oc-accent) 14%, transparent)'

  return (
    <section
      aria-label="Ressenti du jour"
      className={`${CARD} @container`}
      style={{ backgroundImage: `radial-gradient(360px 280px at 14% 40%, ${halo}, transparent 70%)` }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className={TITLE}>Ressenti du jour</h2>
        <button
          type="button"
          onClick={onOpen}
          aria-label="Modifier mon ressenti"
          className="oc-tap inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[var(--oc-surface-muted)] px-3 text-[13px] font-semibold text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-hover)]"
        >
          <Pencil className="h-3.5 w-3.5 text-[var(--oc-accent)]" aria-hidden="true" />
          Modifier
        </button>
      </div>

      {/* Carte étroite : les notes passent sous le visage. */}
      <div className="my-auto grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 py-4 @min-[500px]:gap-x-7 @min-[500px]:gap-y-3">
        <MoodFace
          score={mood.score}
          tone={mood.watch ? 'watch' : 'good'}
          className="h-[88px] w-[88px] @min-[400px]:h-[108px] @min-[400px]:w-[108px] @min-[500px]:row-span-2 @min-[500px]:h-[132px] @min-[500px]:w-[132px]"
        />
        <div className="min-w-0 @min-[500px]:self-end">
          <p className={`text-[25px] font-extrabold leading-[1.1] tracking-[-0.035em] @min-[500px]:text-[30px] ${status.tone === 'warning' ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
            {status.label}
          </p>
          <p className="mt-1.5 text-[14px] leading-[1.45] text-[var(--oc-muted)]">{sentence}</p>
        </div>
        <dl className="col-span-2 grid grid-cols-2 gap-5 @min-[500px]:col-span-1 @min-[500px]:self-start">
          <Rating label="Énergie" value={checkin.energy_rating} Icon={Heart} tint="#fb8fa0" />
          <Rating label="Bien-être" value={checkin.pain_wellness_rating} Icon={Star} tint="var(--oc-accent)" />
        </dl>
      </div>

      {days.length > 0 && (
        <ol aria-label="Tes 7 derniers jours" className="grid grid-cols-7 border-t border-[var(--oc-border)] pt-2.5">
          {days.map((day, index) => <WeekDay key={day.day} day={day} today={index === days.length - 1} />)}
        </ol>
      )}
    </section>
  )
}

function Rating({ label, value, Icon, tint }: { label: string, value: number, Icon: typeof Heart, tint: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-text)]">
        <Icon className="h-4 w-4 shrink-0" style={{ color: tint, fill: tint }} aria-hidden="true" />
        <dt>{label}</dt>
        <dd className="ml-auto whitespace-nowrap text-[18px] font-extrabold tabular-nums">
          {value}<span className="text-[13px] font-medium text-[var(--oc-muted)]"> / 5</span>
        </dd>
      </div>
      <div className="mt-1.5 grid grid-cols-5 gap-[5px]" aria-hidden="true">
        {[1, 2, 3, 4, 5].map(step => (
          <span key={step} className="h-2.5 rounded-full" style={{ background: step <= value ? tint : 'color-mix(in srgb, var(--oc-neutral-mark) 28%, transparent)' }} />
        ))}
      </div>
    </div>
  )
}

function WeekDay({ day, today }: { day: CheckInHistoryDay, today: boolean }) {
  const mood = moodOf(day)
  const date = new Date(`${day.day}T12:00:00`)
  return (
    <li className={`flex flex-col items-center gap-1.5 rounded-[14px] py-2 ${today ? 'bg-[var(--oc-accent-soft)]' : ''}`}>
      {mood
        ? <MoodFace score={mood.score} tone={mood.watch ? 'watch' : 'good'} className="h-7 w-7 @min-[500px]:h-8 @min-[500px]:w-8" />
        : <span aria-hidden="true" className="h-7 w-7 rounded-full border-2 border-dashed border-[var(--oc-border-strong)] @min-[500px]:h-8 @min-[500px]:w-8" />}
      <span aria-hidden="true" className={`text-[13px] uppercase leading-none ${today ? 'font-bold text-[var(--oc-accent)]' : 'font-medium text-[var(--oc-muted)]'}`}>
        {SHORT_DAY.format(date)}
      </span>
      <span className="sr-only">
        {LONG_DAY.format(date)} : {mood ? `énergie ${day.energy_rating} sur 5, bien-être ${day.pain_wellness_rating} sur 5` : 'pas noté'}
      </span>
    </li>
  )
}
