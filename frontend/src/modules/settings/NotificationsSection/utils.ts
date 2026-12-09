import {
  type PushPreferences,
} from '../../pwa/pushApi'


export type NotificationState =
  | 'loading'
  | 'unsupported'
  | 'denied'
  | 'disabled'
  | 'enabled'


export const DEFAULT_PREFERENCES:
PushPreferences = {
  systemEnabled: true,
  syncErrors: true,
  backupErrors: true,
  trainingReminder: false,
}


export function formatDate(
  value: string,
): string {
  const date =
    new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return 'date inconnue'
  }

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    },
  ).format(date)
}
