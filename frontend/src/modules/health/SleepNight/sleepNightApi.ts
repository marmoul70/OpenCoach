export type SleepStage = 'awake' | 'rem' | 'light' | 'deep'

export interface SleepEpisode {
  start: string
  end: string
  bedtime: string
  wake: string
  minutes: number
  asleep_minutes: number
  stages: { stage: SleepStage, start: number, minutes: number }[]
  totals: Record<SleepStage, number>
}

export interface SleepNight {
  day: string
  main: SleepEpisode
  naps: SleepEpisode[]
  /** Nuit hachée ou peu de sommeil profond (règles du coach), sinon absent. */
  remark?: string | null
}

/** Phases de la nuit qui finit ce jour-là (jour du réveil), ou null. */
export async function fetchSleepNight(day: string): Promise<SleepNight | null> {
  const response = await fetch(`/api/training-stats/sleep-stages?day=${day}`)
  if (!response.ok) throw new Error('Phases du sommeil indisponibles.')
  return response.json() as Promise<SleepNight | null>
}
