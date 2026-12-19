/** « Ta semaine » : un visage par jour, les deux notes dessous, et une phrase. */

import { Heart, Star } from 'lucide-react'

import { MoodFace } from '../../../components/ui/MoodFace'
import { CHECKIN_TINTS, moodOf, type CheckInHistoryDay } from '../../../core/checkin'
import { weekNote } from '../feelingText'

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })
const LONG = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })

export function WeekFaces({ days }: { days: CheckInHistoryDay[] | null }) {
  if (!days || days.every(day => day.energy_rating == null)) return null
  const last = days.length - 1
  const note = weekNote(days)

  return (
    <section aria-label="Ta semaine" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ta semaine</h2>
        <span className="flex items-center gap-1 text-[13px] text-[var(--oc-muted)]">
          <Heart className="h-3 w-3" style={{ color: CHECKIN_TINTS.energy, fill: CHECKIN_TINTS.energy }} aria-hidden="true" />énergie ·
          <Star className="h-3 w-3" style={{ color: CHECKIN_TINTS.wellness, fill: CHECKIN_TINTS.wellness }} aria-hidden="true" />bien-être
        </span>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1">
        {days.map((day, index) => {
          const mood = moodOf(day)
          const date = new Date(`${day.day}T12:00:00`)
          const today = index === last
          const label = mood
            ? `${today ? 'Aujourd’hui' : LONG.format(date)} : énergie ${day.energy_rating} sur 5, bien-être ${day.pain_wellness_rating} sur 5`
            : `${today ? 'Aujourd’hui' : LONG.format(date)} : pas noté`
          return (
            <li key={day.day} aria-label={label} className="flex min-w-0 flex-col items-center gap-1">
              <span aria-hidden="true" className={`text-[13px] ${today ? 'font-bold text-[var(--oc-accent)]' : 'font-medium text-[var(--oc-muted)]'}`}>
                {today ? 'Auj.' : WEEKDAY.format(date).toUpperCase()}
              </span>
              <MoodFace score={mood?.score ?? 3} tone={!mood ? 'empty' : mood.watch ? 'watch' : 'good'} className="h-8 w-8" />
              <span aria-hidden="true" className="text-[13px] tabular-nums text-[var(--oc-muted)]">
                {mood ? `${day.energy_rating}·${day.pain_wellness_rating}` : '—'}
              </span>
            </li>
          )
        })}
      </ol>
      {note && <p className="mt-3 border-t border-[var(--oc-border)] pt-3 text-[14px] text-[var(--oc-text)]">{note}</p>}
    </section>
  )
}
