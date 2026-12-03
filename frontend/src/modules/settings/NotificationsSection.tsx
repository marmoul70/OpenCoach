import {
  LoaderCircle,
} from 'lucide-react'

import {
  DeleteDeviceDialog,
} from './NotificationsSection/DeleteDeviceDialog'

import {
  DeviceChannelCard,
} from './NotificationsSection/DeviceChannelCard'

import {
  DevicesCard,
} from './NotificationsSection/DevicesCard'

import {
  EventsCard,
} from './NotificationsSection/EventsCard'

import {
  useNotifications,
} from './NotificationsSection/useNotifications'


export function NotificationsSection() {
  const notifications =
    useNotifications()


  if (notifications.state === 'loading') {
    return (
      <div
        className="
          flex
          min-h-[200px]
          items-center
          justify-center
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
            flex
            items-center
            gap-2
            text-[10.5px]
            text-[var(--oc-muted-soft)]
          "
        >
          <LoaderCircle
            className="
              h-4
              w-4
              animate-spin
              text-emerald-500
            "
          />

          Vérification des notifications…
        </div>
      </div>
    )
  }


  return (
    <div
      className="
        space-y-3
      "
    >

      {/* =================================================
          DEVICE CHANNEL
          ================================================= */}

      <DeviceChannelCard notifications={notifications} />


      {/* =================================================
          EVENTS
          ================================================= */}

      <EventsCard notifications={notifications} />


      {/* =================================================
          DEVICES
          ================================================= */}

      <DevicesCard notifications={notifications} />

      {notifications.deviceToDelete && (
        <DeleteDeviceDialog notifications={notifications} />
      )}
    </div>
  )
}
