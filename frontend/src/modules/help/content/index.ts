import type { HelpTopic } from '../types'

import { ACCOUNT_TOPICS } from './account'
import { ADMIN_TOPICS } from './admin'
import { DAILY_TOPICS } from './daily'
import { GEAR_TOPICS } from './gear'
import { METHOD_TOPICS } from './method'
import { RACE_TOPICS } from './races'
import { START_TOPICS } from './start'
import { TRACKING_TOPICS } from './tracking'
import { TRAINING_TOPICS } from './training'


/** Toutes les rubriques, dans l'ordre du menu. */
export const HELP_TOPICS: HelpTopic[] = [
  ...START_TOPICS,
  ...DAILY_TOPICS,
  ...TRAINING_TOPICS,
  ...METHOD_TOPICS,
  ...RACE_TOPICS,
  ...TRACKING_TOPICS,
  ...GEAR_TOPICS,
  ...ACCOUNT_TOPICS,
  ...ADMIN_TOPICS,
]
