/** Valeurs de départ du formulaire d'un rappel. */

import type { Reminder, ReminderDraft } from './remindersApi'
import { localIso } from './reminderText'

export interface ReminderPrefill {
  title?: string
  raceId?: string
}

export function initialDraft(reminder: Reminder | null, prefill: ReminderPrefill, today: Date): ReminderDraft {
  if (reminder) {
    return { title: reminder.title, remind_on: reminder.remind_on, remind_at: reminder.remind_at, note: reminder.note, race_id: reminder.race_id }
  }
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  return { title: prefill.title ?? '', remind_on: localIso(tomorrow), remind_at: '09:00', note: null, race_id: prefill.raceId ?? null }
}
