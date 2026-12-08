/**
 * La semaine en un coup d'œil : un trait par jour, dont la hauteur suit la
 * durée prévue et la couleur la zone la plus haute du jour. Plein quand la
 * séance est faite, en pointillés quand elle reste à faire, barré gris
 * quand elle a été manquée. Un appui fait défiler jusqu'au jour.
 */

import {
  zoneColor,
} from '../../today/zones'

import type {
  DayLoad,
} from './weekLoad'

import {
  formatMinutes,
  scrollToDay,
} from './weekLoad'


const BAR_HEIGHT = 96


function dayLetters(
  date: string,
): { weekday: string, day: string } {
  const value = new Date(`${date}T12:00:00`)
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
    .format(value)
    .replace('.', '')

  return {
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    day: String(value.getDate()),
  }
}


function stateLabel(
  day: DayLoad,
): string {
  switch (day.state) {
    case 'done':
      return 'faite'
    case 'partial':
      return 'en partie faite'
    case 'skipped':
      return 'manquée'
    case 'planned':
      return 'à faire'
    default:
      return 'repos'
  }
}


export function WeekLoadStrip({
  days,
}: {
  days: DayLoad[]
}) {
  const longest = Math.max(60, ...days.map((day) => day.minutes))

  return (
    <div
      role="list"
      aria-label="Charge de chaque jour"
      className="grid grid-cols-7 gap-1.5 sm:gap-3"
    >
      {days.map((day) => {
        const { weekday, day: number } = dayLetters(day.date)
        const height = day.minutes > 0
          ? Math.max(22, Math.round((day.minutes / longest) * BAR_HEIGHT))
          : 4
        const color = day.zone ? zoneColor(day.zone) : 'var(--oc-border-strong)'
        const doneShare = day.minutes > 0 ? day.doneMinutes / day.minutes : 0

        return (
          <button
            key={day.date}
            type="button"
            role="listitem"
            onClick={() => scrollToDay(day.date)}
            aria-label={`${weekday} ${number} : ${day.minutes > 0 ? `${formatMinutes(day.minutes)}, ${stateLabel(day)}` : 'repos'}`}
            className={[
              'group flex flex-col items-center gap-2 rounded-[8px] px-1 pb-2 pt-3 transition',
              day.isToday
                ? 'bg-[var(--oc-accent-soft)]'
                : 'hover:bg-[var(--oc-surface-muted)]',
            ].join(' ')}
          >
            <span className="flex items-end justify-center" style={{ height: BAR_HEIGHT }}>
              {day.state === 'rest' && (
                <span className="block h-1 w-5 rounded-full bg-[var(--oc-border-strong)]" />
              )}

              {day.state === 'skipped' && (
                <span
                  className="block w-3.5 rounded-full sm:w-4"
                  style={{
                    height,
                    background: 'repeating-linear-gradient(135deg, var(--oc-border-strong) 0 3px, transparent 3px 7px)',
                    boxShadow: 'inset 0 0 0 1.5px var(--oc-border-strong)',
                  }}
                />
              )}

              {(day.state === 'done' || day.state === 'planned' || day.state === 'partial') && (
                <span
                  className="relative block w-3.5 overflow-hidden rounded-full sm:w-4"
                  style={{
                    height,
                    boxShadow: `inset 0 0 0 2px ${color}`,
                    background: `color-mix(in srgb, ${color} 18%, transparent)`,
                  }}
                >
                  {doneShare > 0 && (
                    <span
                      className="absolute inset-x-0 bottom-0 block"
                      style={{ height: `${doneShare * 100}%`, background: color }}
                    />
                  )}
                </span>
              )}
            </span>

            <span className="flex flex-col items-center leading-tight">
              <span
                className={[
                  'text-[13px] font-medium',
                  day.isToday ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]',
                ].join(' ')}
              >
                {weekday}
              </span>
              <span
                className={[
                  'text-[17px] font-bold tabular-nums',
                  day.isToday ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]',
                ].join(' ')}
              >
                {number}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
