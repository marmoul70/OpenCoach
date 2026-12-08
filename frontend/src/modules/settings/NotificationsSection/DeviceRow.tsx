import {
  MonitorSmartphone,
  Trash2,
} from 'lucide-react'

import {
  type PushDevice,
} from '../../pwa/pushApi'

import {
  formatDate,
} from './utils'


export function DeviceRow({
  device,
  divided,
  onDelete,
}: {
  device: PushDevice
  divided: boolean
  onDelete?: () => void
}) {
  return (
    <div
      className={[
        (
          'flex items-center '
          + 'gap-3 px-4 py-3'
        ),
        divided
          ? (
              'border-t '
              + 'border-[var(--oc-border)] '
              + ''
            )
          : '',
      ].join(' ')}
    >
      <div
        className="
          flex
          h-8
          w-8
          shrink-0
          items-center
          justify-center
          rounded-[9px]
          bg-[var(--oc-surface-muted)]
          text-[var(--oc-muted-soft)]
          dark:bg-[var(--oc-surface-muted)]
          dark:text-[var(--oc-muted)]
        "
      >
        <MonitorSmartphone
          className="
            h-4
            w-4
          "
        />
      </div>

      <div
        className="
          min-w-0
          flex-1
        "
      >
        <div
          className="
            flex
            items-center
            gap-1.5
          "
        >
          <p
            className="
              truncate
              text-[13px]
              font-semibold
              text-[var(--oc-text-secondary)]
              dark:text-[var(--oc-muted-soft)]
            "
          >
            {device.device_name}
          </p>

          {device.current && (
            <span
              className="
                inline-flex
                items-center
                gap-1
                rounded-full
                bg-[var(--oc-success-soft)]
                px-1.5
                py-0.5
                text-[13px]
                font-semibold
                text-[var(--oc-success)]
               
               
              "
            >
              <span
                className="
                  h-1
                  w-1
                  rounded-full
                  bg-[var(--oc-accent)]
                "
              />

              Cet appareil
            </span>
          )}
        </div>

        <p
          className="
            mt-0.5
            text-[13px]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {device.browser}
          {' · '}
          {
            formatDate(
              device.created_at,
            )
          }
        </p>
      </div>

      {onDelete && (
        <button
          type="button"
          aria-label={
            'Supprimer '
            + device.device_name
          }
          title="Supprimer cet appareil"
          onClick={onDelete}
          className="
            flex
            h-8
            w-8
            shrink-0
            items-center
            justify-center
            rounded-[8px]
            text-[var(--oc-muted-soft)]
            transition
            hover:bg-red-50
            hover:text-red-500
            dark:text-[var(--oc-text-secondary)]
            dark:hover:bg-red-500/[0.08]
            dark:hover:text-red-400
          "
        >
          <Trash2
            className="
              h-3.5
              w-3.5
            "
          />
        </button>
      )}
    </div>
  )
}
