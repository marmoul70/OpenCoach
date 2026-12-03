import {
  CalendarClock,
  CloudCog,
  DatabaseBackup,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import {
  NotificationPreference,
  SubPreference,
  FutureNotification,
} from './parts'

import type {
  NotificationsState,
} from './useNotifications'


/** Préférences par type d’événement notifié. */
export function EventsCard({
  notifications,
}: {
  notifications: NotificationsState
}) {
  const {
    preferences,
    savePreferences,
    enabled,
  } = notifications

  return (
    <section
      className="
        overflow-hidden
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-white/[0.065]
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          border-b
          border-[var(--oc-border)]
          px-4
          py-3
          dark:border-white/[0.06]
        "
      >
        <p
          className="
            text-[9px]
            font-bold
            uppercase
            tracking-[0.1em]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          Événements
        </p>

        <p
          className="
            mt-1
            text-[11.5px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-text-secondary)]
          "
        >
          Notifications automatiques
        </p>
      </div>


      <NotificationPreference
        icon={
          <CalendarClock
            className="
              h-4
              w-4
            "
          />
        }
        title="Séance du lendemain"
        description="
          Rappel de la séance prévue
          le lendemain à 20 h.
        "
        checked={
          preferences.trainingReminder
        }
        disabled={!enabled}
        onChange={checked =>
          void savePreferences({
            ...preferences,

            trainingReminder:
              checked,
          })
        }
      />


      <NotificationPreference
        icon={
          <ShieldCheck
            className="
              h-4
              w-4
            "
          />
        }
        title="Alertes système"
        description="
          Active les alertes techniques
          importantes d'OpenCoach.
        "
        checked={
          preferences.systemEnabled
        }
        disabled={!enabled}
        onChange={checked =>
          void savePreferences({
            ...preferences,

            systemEnabled:
              checked,
          })
        }
      />


      {preferences.systemEnabled && (
        <div
          className="
            border-t
            border-[var(--oc-border)]
            bg-[var(--oc-surface-muted)]
            px-4
            py-2
            dark:border-white/[0.06]
            dark:bg-[var(--oc-surface-muted)]
          "
        >
          <SubPreference
            icon={
              <CloudCog
                className="
                  h-3.5
                  w-3.5
                "
              />
            }
            title="
              Erreur de synchronisation
            "
            checked={
              preferences.syncErrors
            }
            disabled={!enabled}
            onChange={checked =>
              void savePreferences({
                ...preferences,

                syncErrors:
                  checked,
              })
            }
          />

          <SubPreference
            icon={
              <DatabaseBackup
                className="
                  h-3.5
                  w-3.5
                "
              />
            }
            title="
              Erreur de sauvegarde
            "
            checked={
              preferences.backupErrors
            }
            disabled={!enabled}
            onChange={checked =>
              void savePreferences({
                ...preferences,

                backupErrors:
                  checked,
              })
            }
          />
        </div>
      )}


      <FutureNotification
        icon={
          <Sparkles
            className="
              h-4
              w-4
            "
          />
        }
        title="Coaching et adaptations"
      />

      <FutureNotification
        icon={
          <MonitorSmartphone
            className="
              h-4
              w-4
            "
          />
        }
        title="Activités synchronisées"
      />
    </section>
  )
}
