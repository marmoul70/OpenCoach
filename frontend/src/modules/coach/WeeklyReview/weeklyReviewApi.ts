/** Bilan de la semaine du coach (dernière semaine close). */

export interface ReviewPoint {
  title: string
  text: string
}

export interface WeeklyReview {
  weekStart: string
  weekEnd: string
  showOnToday: boolean
  headline: string
  summary: string
  chips: string[]
  progress: ReviewPoint[]
  work: ReviewPoint[]
  body: string | null
  nextTitle: string
  nextLabel: string
  nextText: string
  nextSessions: Array<{ day: string, weekday: string, text: string }>
  /** « Comment j'ai construit ta semaine » quand des jours manquent. */
  nextShapeNote: string | null
  trend: string | null
  raceGap: string | null
}

interface WeeklyReviewApi {
  week_start: string
  week_end: string
  show_on_today: boolean
  headline: string
  summary: string
  chips: string[]
  progress: ReviewPoint[]
  work: ReviewPoint[]
  body: string | null
  next_title: string
  next_label?: string
  next_text: string
  next_sessions: Array<{ day: string, weekday: string, text: string }>
  next_shape_note?: string | null
  trend?: string | null
  race_gap?: string | null
}

export function toWeeklyReview(data: WeeklyReviewApi): WeeklyReview {
  return {
    weekStart: data.week_start,
    weekEnd: data.week_end,
    showOnToday: data.show_on_today,
    headline: data.headline,
    summary: data.summary,
    chips: data.chips,
    progress: data.progress,
    work: data.work,
    body: data.body,
    nextTitle: data.next_title,
    nextLabel: data.next_label ?? 'La semaine prochaine',
    nextText: data.next_text,
    nextSessions: data.next_sessions,
    nextShapeNote: data.next_shape_note ?? null,
    trend: data.trend ?? null,
    raceGap: data.race_gap ?? null,
  }
}

export async function fetchWeeklyReview(): Promise<WeeklyReview | null> {
  const response = await fetch('/api/coach/weekly-review', { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Bilan de la semaine indisponible.')
  const data = (await response.json()) as WeeklyReviewApi | null
  return data ? toWeeklyReview(data) : null
}
