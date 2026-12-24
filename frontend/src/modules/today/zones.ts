/**
 * Profil d'intensité d'une séance : une suite de segments colorés par
 * zone (Z1 à Z5), proportionnels à la durée de chaque bloc prescrit.
 * Les couleurs de zones sont les mêmes partout (tokens --oc-zone-*).
 */

import type {
  TrainingSession,
} from '../training/types'


export type Zone = 1 | 2 | 3 | 4 | 5


export interface ZoneSegment {
  zone: Zone
  minutes: number
}


const INTENSITY_ZONES: Record<string, Zone> = {
  very_easy: 1,
  recovery: 1,
  easy: 2,
  moderate: 3,
  hard: 4,
  very_hard: 5,
  high: 5,
}


export function zoneColor(
  zone: Zone,
): string {
  return `var(--oc-zone-${zone})`
}


/** Lit « Z2 », « Z2: 145–153 bpm », « Z4-Z5 »… et garde la zone la plus haute. */
export function parseZoneLabel(
  label: string | null | undefined,
): Zone | null {
  if (!label) {
    return null
  }

  const matches = [
    ...label.matchAll(/Z\s?([1-5])/gi),
  ].map(
    (match) => Number(match[1]) as Zone,
  )

  if (matches.length === 0) {
    return null
  }

  return Math.max(...matches) as Zone
}


const NON_CARDIO_TYPES = /^(strength|mobility|proprio|gym)/
const NON_CARDIO_SPORTS = /strength|renfo|muscu|weight|yoga|pilates|stretch|étirement|souplesse|mobilit|proprio|hybride|hybrid/i

/**
 * Séance qui ne travaille pas le cardio (renfo, muscu, proprio, souplesse, yoga…) : ni allure ni zone
 * cardiaque, dessinée en gris partout (Plan, Aujourd'hui, Coach, page de la séance), une case par série.
 */
export function isNonCardioSession(session: { type?: string, sportType?: string }): boolean {
  return NON_CARDIO_TYPES.test(session.type ?? '') || NON_CARDIO_SPORTS.test(session.sportType ?? '')
}

/**
 * Séries prévues, exercice par exercice, lues dans la consigne (« 1) Squat 3 × 8; 2) … » → [3, …]).
 * Vide si la séance n'a pas d'exercices détaillés (yoga, séance ajoutée à la main).
 */
export function seriesOf(session: { description?: string, prescription?: Record<string, unknown> }): number[] {
  const structure = session.prescription?.work_structure as { description?: unknown } | null | undefined
  const text = typeof structure?.description === 'string' ? structure.description : session.description ?? ''
  const list = text.split(/Exercices\s*:/)[1]
  if (!list) return []
  const series: number[] = []
  for (const item of list.split(/(?:^|[;\n])\s*\d+\)\s*/).slice(1)) {
    const count = /(\d+)\s*×/.exec(item)
    if (count) series.push(Math.min(10, Number(count[1])))
  }
  return series
}

export const NON_CARDIO_COLOR = 'var(--oc-neutral-mark)'

/** Couleur d'une séance : celle de sa zone, gris pour une séance sans cardio. */
export function sessionColor(session: Pick<TrainingSession, 'heartRateZone' | 'intensity' | 'type' | 'sportType'>): string {
  return isNonCardioSession(session) ? NON_CARDIO_COLOR : zoneColor(sessionZone(session))
}

export function sessionZone(
  session: Pick<TrainingSession, 'heartRateZone' | 'intensity'>,
): Zone {
  return (
    parseZoneLabel(session.heartRateZone)
    ?? INTENSITY_ZONES[session.intensity]
    ?? 2
  )
}


interface PrescriptionTarget {
  reference?: string
  label?: string
}


interface PrescriptionBlock {
  duration_minutes?: number | null
  phase?: string
  intensity?: {
    targets?: PrescriptionTarget[]
  }
}


export function sessionZoneSegments(
  session: TrainingSession,
): ZoneSegment[] {
  const fallback: ZoneSegment[] = [
    {
      zone: sessionZone(session),
      minutes: session.durationMinutes || 1,
    },
  ]

  const blocks =
    (session.prescription?.blocks ?? []) as PrescriptionBlock[]

  if (!Array.isArray(blocks) || blocks.length === 0) {
    return fallback
  }

  const segments = blocks
    .map((block): ZoneSegment | null => {
      const minutes = block.duration_minutes ?? 0

      if (minutes <= 0) {
        return null
      }

      const heartRate = block.intensity?.targets?.find(
        (target) => target.reference === 'heart_rate',
      )

      const zone =
        parseZoneLabel(heartRate?.label)
        ?? (
          block.phase === 'warmup' || block.phase === 'cooldown'
            ? 1
            : sessionZone(session)
        )

      return {
        zone,
        minutes,
      }
    })
    .filter(
      (segment): segment is ZoneSegment => segment !== null,
    )

  return segments.length > 0
    ? segments
    : fallback
}


/**
 * Zone cardiaque écrite pareil partout : « Z4 · 163–170 bpm » ; une zone
 * facile qui part de la zone 1 (dont le bas est la FC de repos) : « < 153 bpm ».
 */
export function readableZone(raw: string | null | undefined): string | null {
  if (!raw) return null
  const text = raw
    .replace(/^FC\s*/, '')
    .replace(/\s*:\s*/, ' · ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1–$2')
    .trim()
  const easy = /^Z1\s*[-–]\s*Z\d\s*·\s*\d+\s*–\s*(\d+)\s*bpm$/.exec(text)
  return easy ? `< ${easy[1]} bpm` : text
}

/** Nombre de tours d'une séance sans cardio : l'exercice qui a le plus de séries. */
export function roundsOf(session: { description?: string, prescription?: Record<string, unknown> }): number {
  const series = seriesOf(session)
  return series.length ? Math.max(...series) : 0
}

