export interface SessionGuidanceIntensityTarget {
  reference: string
  label: string

  minimum: number
  maximum: number

  unit: string

  speed_min_kmh: number | null
  speed_max_kmh: number | null

  pace_fastest_seconds_per_km:
    number | null

  pace_slowest_seconds_per_km:
    number | null
}


export interface SessionGuidanceStep {
  title: string
  description: string

  duration_minutes: number | null

  intensity_target: string | null
  heart_rate_target: string | null

  intensity_targets:
    SessionGuidanceIntensityTarget[]

  repetitions: number | null

  work_distance_meters: number | null

  repetition_fast_seconds: number | null
  repetition_slow_seconds: number | null

  recovery_description:
    string | null

  // Déroulé du travail : une ligne par série, à faire interval_rounds fois.
  intervals?: { work: string; recovery: string | null }[]
  interval_rounds?: number
  work_total?: string | null

  /** Repère principal, celui que suit la montre. */
  guide?: 'pace' | 'heart_rate' | 'rpe'
  /** Une ligne sous le repère. */
  cue?: string | null
}

export interface SessionBriefTile {
  category: string
  title: string
  detail: string
  /** Version complète, montrée dans le panneau. */
  text: string
}

/** L'essentiel d'une séance encore à faire. */
export interface SessionBrief {
  key_title: string | null
  key_detail: string | null
  /** La consigne vient de ta forme du jour. */
  key_alert: boolean
  tiles: SessionBriefTile[]
  /** Prises, en minutes depuis le départ. */
  fuel_minutes: number[]
}


export interface SessionPersonalAdvice {
  category: string
  title: string
  message: string
}

export interface StrengthExercise {
  name: string
  sets: number
  /** « 12 », « 10 par jambe », « 30 s », « 20 s par côté »… */
  reps: string
  how: string | null
  avoid: string | null
  /** Comment respirer pendant l'exercice. */
  breath?: string | null
}

export interface SessionGuidance {
  session_type: string

  objective: string

  coach_rationale: string

  terrain_recommendation: string

  preparation: string[]

  warmup: SessionGuidanceStep[]

  main_set: SessionGuidanceStep[]

  cooldown: SessionGuidanceStep[]

  execution_advice: string[]

  warnings: string[]

  analysis_targets: string[]

  personal_advice?: SessionPersonalAdvice[]

  brief?: SessionBrief | null

  /** Renforcement détaillé : ouvre le mode guidé. */
  exercises?: StrengthExercise[]
  /** Échauffement guidé, enchaîné avant les exercices. */
  warmup_exercises?: StrengthExercise[]

  /** Gammes de la fin d'échauffement (clé de `/api/coach/drills`). */
  drills?: string | null
}


export async function fetchSessionGuidance(
  sessionId: string,
): Promise<SessionGuidance> {
  const response = await fetch(
    (
      '/api/training-sessions/'
      + `${sessionId}/guidance`
    ),
  )

  if (!response.ok) {
    let message =
      'Impossible de charger '
      + 'les consignes de la séance.'

    try {
      const payload =
        await response.json()

      if (
        typeof payload?.detail
        === 'string'
      ) {
        message =
          payload.detail
      }
    } catch {
      // Réponse HTTP non JSON.
    }

    throw new Error(
      message
    )
  }

  return response.json() as Promise<
    SessionGuidance
  >
}
