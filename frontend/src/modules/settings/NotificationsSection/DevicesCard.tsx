import {
  MonitorSmartphone,
} from 'lucide-react'

import {
  DeviceRow,
} from './DeviceRow'

import type {
  NotificationsState,
} from './useNotifications'


/** Appareils enregistrés pour recevoir les notifications. */
export function DevicesCard({
  notifications,
}: {
  notifications: NotificationsState
}) {
  const {
    devices,
    setDeviceToDelete,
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
          Appareils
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
          Appareils connectés
        </p>
      </div>


      {devices.length === 0 ? (
        <div
          className="
            px-4
            py-5
            text-center
          "
        >
          <MonitorSmartphone
            className="
              mx-auto
              h-5
              w-5
              text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-text-secondary)]
            "
          />

          <p
            className="
              mt-2
              text-[10px]
              text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-muted)]
            "
          >
            Aucun appareil connecté.
          </p>
        </div>
      ) : (
        <div>
          {devices.map(
            (device, index) => (
              <DeviceRow
                key={device.id}
                device={device}
                divided={
                  index > 0
                }
                onDelete={
                  device.current
                    ? undefined
                    : () =>
                        setDeviceToDelete(
                          device,
                        )
                }
              />
            ),
          )}
        </div>
      )}
    </section>
  )
}
