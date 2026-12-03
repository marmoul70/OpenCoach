import {
  LoaderCircle,
  Trash2,
} from 'lucide-react'

import type {
  NotificationsState,
} from './useNotifications'


/** Confirmation de suppression d’un appareil enregistré. */
export function DeleteDeviceDialog({
  notifications,
}: {
  notifications: NotificationsState
}) {
  const {
    deviceToDelete,
    setDeviceToDelete,
    deletingDevice,
    confirmDeleteDevice,
  } = notifications

  if (!deviceToDelete) {
    return null
  }

  return (
    <div
      className="
        fixed
        inset-0
        z-[100]
        flex
        items-center
        justify-center
        bg-black/45
        px-4
        backdrop-blur-[2px]
      "
      onClick={() => {
        if (!deletingDevice) {
          setDeviceToDelete(null)
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-device-title"
        className="
          w-full
          max-w-[380px]
          rounded-[14px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          p-5
          shadow-2xl
          dark:border-white/[0.08]
          dark:bg-[var(--oc-surface)]
        "
        onClick={event => {
          event.stopPropagation()
        }}
      >
        <div
          className="
            flex
            h-10
            w-10
            items-center
            justify-center
            rounded-[10px]
            bg-red-50
            text-red-500
            dark:bg-red-500/[0.08]
          "
        >
          <Trash2
            className="
              h-[18px]
              w-[18px]
            "
          />
        </div>

        <h3
          id="delete-device-title"
          className="
            mt-4
            text-[15px]
            font-bold
            text-[var(--oc-text)]
            dark:text-white
          "
        >
          Supprimer cet appareil ?
        </h3>

        <p
          className="
            mt-2
            text-[11px]
            leading-relaxed
            text-[var(--oc-muted)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {deviceToDelete.device_name}
          {' · '}
          {deviceToDelete.browser}
          {' ne recevra plus les '}
          notifications OpenCoach.
        </p>

        <div
          className="
            mt-5
            flex
            justify-end
            gap-2
          "
        >
          <button
            type="button"
            disabled={deletingDevice}
            onClick={() =>
              setDeviceToDelete(null)
            }
            className="
              h-9
              rounded-[8px]
              border
              border-[var(--oc-border)]
              px-3
              text-[10px]
              font-semibold
              text-[var(--oc-text-secondary)]
              transition
              hover:bg-[var(--oc-surface-muted)]
              disabled:opacity-40
              dark:border-white/[0.08]
              dark:text-[var(--oc-muted-soft)]
              dark:hover:bg-[var(--oc-surface-hover)]
            "
          >
            Annuler
          </button>

          <button
            type="button"
            disabled={deletingDevice}
            onClick={() =>
              void confirmDeleteDevice()
            }
            className="
              flex
              h-9
              items-center
              gap-1.5
              rounded-[8px]
              bg-red-600
              px-3
              text-[10px]
              font-semibold
              text-white
              transition
              hover:bg-red-700
              disabled:opacity-50
            "
          >
            {deletingDevice ? (
              <LoaderCircle
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                "
              />
            ) : (
              <Trash2
                className="
                  h-3.5
                  w-3.5
                "
              />
            )}

            Supprimer
          </button>
        </div>
      </div>
    </div>
  )
}
