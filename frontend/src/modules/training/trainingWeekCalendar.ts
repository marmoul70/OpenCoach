import type {
  TrainingSession,
} from './types'


export interface TrainingWeekDay {
  label: string
  date: string
  sessions: TrainingSession[]
  isToday: boolean
}


const dayLabels = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
]


export function getWeekSessions(
  sessions: TrainingSession[],
  weekStart: string,
): TrainingWeekDay[] {
  const today =
    new Date()

  const monday =
    new Date(
      `${weekStart}T12:00:00`,
    )

  const todayString =
    formatLocalDate(
      today,
    )

  return dayLabels.map(
    (
      label,
      index,
    ) => {
      const date =
        new Date(
          monday,
        )

      date.setDate(
        monday.getDate()
        + index,
      )

      const dateString =
        formatLocalDate(
          date,
        )

      return {
        label,
        date:
          dateString,

        sessions:
          sessions.filter(
            (session) =>
              session.date
              === dateString,
          ),

        isToday:
          dateString
          === todayString,
      }
    },
  )
}


export function formatLocalDate(
  date: Date,
): string {
  const year =
    date.getFullYear()

  const month =
    String(
      date.getMonth()
      + 1,
    ).padStart(
      2,
      '0',
    )

  const day =
    String(
      date.getDate(),
    ).padStart(
      2,
      '0',
    )

  return (
    `${year}-${month}-${day}`
  )
}
