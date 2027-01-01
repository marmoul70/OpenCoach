/**
 * Charge de chaque jour de la semaine, pour la bande « un trait par jour »
 * de l'onglet Plan : durée prévue, durée réalisée, zone la plus haute et
 * état du jour.
 */

import {
  isNonCardioSession, sessionZone,
  type Zone,
} from '../../today/zones'

import type {
  TrainingSession,
} from '../types'
import { isOffProgramme } from '../../../core/training/extraSession'


export type DayState =
  | 'done'
  | 'partial'
  | 'planned'
  | 'skipped'
  | 'rest'


export interface DayLoad {
  date: string
  isToday: boolean
  minutes: number
  doneMinutes: number
  zone: Zone | null
  state: DayState
}


export interface WeekTotals {
  sessions: number
  doneSessions: number
  /** Séances faites en plus du programme : comptées dans le temps réalisé. */
  extraSessions: number
  plannedMinutes: number
  /** Temps réel de tout ce qui est fait, séances en plus comprises. */
  doneMinutes: number
  /** Part des séances en plus dans `doneMinutes`. */
  extraMinutes: number
  /** D+ prévu des séances de la semaine (trail), 0 sinon. */
  plannedElevationM?: number
  /** « Comment j'ai construit ta semaine » quand des jours manquent (serveur). */
  shapeNote?: string | null
}


/** Séances du programme (ni repos ni séance en plus). */
export function isTrainingSession(
  session: TrainingSession,
): boolean {
  return session.type !== 'rest' && !isOffProgramme(session)
}


/** Séance en plus (ajoutée, ou renfo guidé, test…) et faite. */
export function isExtraSession(
  session: TrainingSession,
): boolean {
  return isOffProgramme(session) && session.status === 'completed'
}


export function dayLoad(
  date: string,
  sessions: TrainingSession[],
  isToday: boolean,
): DayLoad {
  const training = sessions.filter((session) => isTrainingSession(session) || isExtraSession(session))

  if (training.length === 0) {
    return {
      date,
      isToday,
      minutes: 0,
      doneMinutes: 0,
      zone: null,
      state: 'rest',
    }
  }

  const minutes = training.reduce((sum, session) => sum + (session.durationMinutes || 0), 0)
  const done = training.filter((session) => session.status === 'completed')
  const skipped = training.filter((session) => session.status === 'skipped')
  const doneMinutes = done.reduce((sum, session) => sum + (session.durationMinutes || 0), 0)
  // Le renforcement n'a pas de zone : un jour de renfo seul reste gris.
  const zoned = training.filter((session) => !isNonCardioSession(session))
  const zone = zoned.length > 0 ? Math.max(...zoned.map((session) => sessionZone(session))) as Zone : null

  let state: DayState = 'planned'
  if (done.length === training.length) {
    state = 'done'
  } else if (skipped.length === training.length) {
    state = 'skipped'
  } else if (done.length > 0) {
    state = 'partial'
  }

  return {
    date,
    isToday,
    minutes,
    doneMinutes,
    zone,
    state,
  }
}


export function weekTotals(
  sessions: TrainingSession[],
): WeekTotals {
  const training = sessions.filter(isTrainingSession)
  const done = training.filter((session) => session.status === 'completed')
  const extra = sessions.filter(isExtraSession)

  return {
    sessions: training.length,
    doneSessions: done.length,
    extraSessions: extra.length,
    plannedMinutes: training.reduce((sum, session) => sum + (session.durationMinutes || 0), 0),
    doneMinutes: [...done, ...extra].reduce((sum, session) => sum + (session.durationMinutes || 0), 0),
    extraMinutes: extra.reduce((sum, session) => sum + (session.durationMinutes || 0), 0),
    plannedElevationM: plannedElevation(sessions),
  }
}


/** Temps fait sur le programme seul : c'est lui qui se compare au temps prévu. */
export function programmeMinutes(totals: Pick<WeekTotals, 'doneMinutes' | 'extraMinutes'>): number {
  return Math.max(0, totals.doneMinutes - totals.extraMinutes)
}


/** « + 2 en plus · 1 h 20 », vide sans séance en plus. */
export function extraText(totals: Pick<WeekTotals, 'extraSessions' | 'extraMinutes'>): string {
  if (totals.extraSessions <= 0) return ''
  return `+ ${totals.extraSessions} en plus${totals.extraMinutes > 0 ? ` · ${formatMinutes(totals.extraMinutes)}` : ''}`
}


/** D+ prévu de la semaine : somme des séances du programme qui en ont un. */
export function plannedElevation(
  sessions: TrainingSession[],
): number {
  return Math.round(
    sessions
      .filter(isTrainingSession)
      .filter(session => session.status !== 'skipped')
      .reduce((sum, session) => sum + (session.elevationGainM || 0), 0),
  )
}


export function formatMinutes(
  minutes: number,
): string {
  const rounded = Math.round(minutes)
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60

  if (hours === 0) {
    return `${rest} min`
  }

  return `${hours} h ${String(rest).padStart(2, '0')}`
}



/** « 45 min », « 2 h », « 2 h 20 » : la durée d'une séance comme on la dit. */
export function readableMinutes(minutes: number): string {
  return formatMinutes(minutes).replace(/ h 00$/, ' h')
}
