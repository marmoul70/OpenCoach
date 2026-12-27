import {
  Bell,
  BellOff,
  CircleAlert,
  Smartphone,
} from 'lucide-react'

import { needsIosInstall } from '../../pwa/installHint'
import {
  SummaryMetric,
  NotificationStatus,
  StateMessage,
} from './parts'

import type {
  NotificationsState,
} from './useNotifications'


/** Canal « cet appareil » : état de l’abonnement push et bouton d’activation. */
import { TestNotificationButton } from './TestNotificationButton'

export function DeviceChannelCard({
  notifications,
}: {
  notifications: NotificationsState
}) {
  const {
    state,
    busy,
    devices,
    enableNotifications,
    disableNotifications,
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
       
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          relative
          overflow-hidden
          px-4
          py-4
        "
      >
        <div
          className="
            pointer-events-none
            absolute
            -right-14
            -top-20
            h-44
            w-44
            rounded-full
            bg-[var(--oc-accent-soft)]
            blur-3xl
          "
        />

        <div
          className="
            relative
            flex
            items-start
            justify-between
            gap-3
          "
        >
          <div
            className="
              flex
              min-w-0
              items-start
              gap-3
            "
          >
            <div
              className="
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center
                rounded-[11px]
                bg-[var(--oc-accent-soft)]
                text-[var(--oc-accent)]
               
               
              "
            >
              <Smartphone
                className="
                  h-[18px]
                  w-[18px]
                "
              />
            </div>

            <div>
              <div
                className="
                  flex
                  flex-wrap
                  items-center
                  gap-2
                "
              >
                <h3
                  className="
                    text-[14px]
                    font-bold
                    tracking-[-0.02em]
                    text-[var(--oc-text)]
                   
                  "
                >
                  Cet appareil
                </h3>

                <NotificationStatus
                  state={state}
                />
              </div>

              <p
                className="
                  mt-1
                  text-[13px]
                  text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted)]
                "
              >
                Notifications Web / PWA
                OpenCoach.
              </p>
            </div>
          </div>


          {enabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void disableNotifications()
              }
              className="
                flex
                h-8
                shrink-0
                items-center
                gap-1.5
                rounded-[8px]
                border
                border-red-500/20
                px-2.5
                text-[13px]
                font-semibold
                text-red-500
                transition
                hover:border-red-500/35
                hover:bg-red-50
                disabled:opacity-40
                dark:hover:bg-red-500/[0.06]
              "
            >
              <BellOff
                className="
                  h-3
                  w-3
                "
              />

              Désactiver
            </button>
          ) : (
            <button
              type="button"
              disabled={
                busy
                || state === 'unsupported'
                || state === 'denied'
              }
              onClick={() =>
                void enableNotifications()
              }
              className="
                flex
                h-8
                shrink-0
                items-center
                gap-1.5
                rounded-[8px]
                bg-[var(--oc-accent-solid)]
                px-3
                text-[13px]
                font-semibold
                text-white
                transition
                hover:bg-[var(--oc-accent-solid-hover)]
                disabled:cursor-not-allowed
                disabled:bg-[var(--oc-surface-muted)]
                disabled:text-[var(--oc-muted-soft)]
                dark:disabled:bg-[var(--oc-surface-muted)]
                dark:disabled:text-[var(--oc-text-secondary)]
              "
            >
              <Bell
                className="
                  h-3
                  w-3
                "
              />

              Activer
            </button>
          )}
        </div>
      </div>


      <div
        className="
          grid
          grid-cols-1
          border-t
          border-[var(--oc-border)]
         
        "
      >
        <SummaryMetric
          label="Appareils"
          value={
            String(
              devices.length,
            )
          }
        />

      </div>


      {enabled && <TestNotificationButton />}

      {state === 'denied' && (
        <StateMessage
          icon={
            <CircleAlert
              className="
                h-3.5
                w-3.5
              "
            />
          }
          tone="warning"
        >
          Les notifications sont
          bloquées dans les réglages
          de cet appareil.
        </StateMessage>
      )}

      {state === 'unsupported' && (
        <StateMessage
          icon={
            <CircleAlert
              className="
                h-3.5
                w-3.5
              "
            />
          }
          tone="neutral"
        >
          {needsIosInstall()
            ? 'Sur iPhone, installe d’abord OpenCoach : bouton Partager, puis « Sur l’écran d’accueil ». Ouvre-le ensuite depuis son icône pour activer les notifications.'
            : 'Les notifications Push ne sont pas disponibles sur cet appareil.'}
        </StateMessage>
      )}
    </section>
  )
}
