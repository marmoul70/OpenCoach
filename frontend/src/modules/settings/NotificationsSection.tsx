import {
  Bell,
  BellOff,
  CalendarClock,
  CircleAlert,
  CloudCog,
  DatabaseBackup,
  LoaderCircle,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react'

import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  deletePushDevice,
  deletePushSubscription,
  fetchPushDevices,
  fetchPushPreferences,
  fetchPushPublicKey,
  savePushSubscription,
  updatePushPreferences,
  urlBase64ToUint8Array,
  type PushDevice,
  type PushPreferences,
} from '../pwa/pushApi'

import {
  type NotificationState,
  DEFAULT_PREFERENCES,
  countActivePreferences,
} from './NotificationsSection/utils'

import {
  NotificationPreference,
  SubPreference,
  FutureNotification,
  SummaryMetric,
  NotificationStatus,
  StateMessage,
} from './NotificationsSection/parts'

import {
  DeviceRow,
} from './NotificationsSection/DeviceRow'


export function NotificationsSection() {
  const {
    toast,
  } = useToast()

  const [
    state,
    setState,
  ] = useState<NotificationState>(
    'loading',
  )

  const [
    busy,
    setBusy,
  ] = useState(false)

  const [
    endpoint,
    setEndpoint,
  ] = useState<
    string | null
  >(null)

  const [
    devices,
    setDevices,
  ] = useState<
    PushDevice[]
  >([])

  const [
    preferences,
    setPreferences,
  ] = useState<
    PushPreferences
  >(
    DEFAULT_PREFERENCES,
  )


  const [
    deviceToDelete,
    setDeviceToDelete,
  ] = useState<
    PushDevice | null
  >(null)

  const [
    deletingDevice,
    setDeletingDevice,
  ] = useState(false)




  const refreshState =
    useCallback(
      async () => {
        if (
          !(
            'serviceWorker'
            in navigator
          )
          || !(
            'PushManager'
            in window
          )
          || !(
            'Notification'
            in window
          )
        ) {
          setState(
            'unsupported',
          )

          return
        }

        if (
          Notification.permission
          === 'denied'
        ) {
          setState(
            'denied',
          )

          return
        }

        try {
          const registration =
            await navigator
              .serviceWorker
              .ready

          const subscription =
            await registration
              .pushManager
              .getSubscription()

          if (!subscription) {
            setEndpoint(null)
            setDevices([])
            setState('disabled')
            return
          }

          setEndpoint(
            subscription.endpoint,
          )

          setState('enabled')

          const [
            loadedDevices,
            loadedPreferences,
          ] = await Promise.all([
            fetchPushDevices(
              subscription.endpoint,
            ),
            fetchPushPreferences(
              subscription.endpoint,
            ),
          ])

          setDevices(
            loadedDevices,
          )

          setPreferences(
            loadedPreferences,
          )
        } catch {
          setState('disabled')
        }
      },
      [],
    )


  useEffect(() => {
    void refreshState()
  }, [
    refreshState,
  ])


  async function enableNotifications() {
    setBusy(true)

    try {
      const permission =
        await Notification
          .requestPermission()

      if (
        permission !== 'granted'
      ) {
        setState(
          permission === 'denied'
            ? 'denied'
            : 'disabled',
        )

        return
      }

      const publicKey =
        await fetchPushPublicKey()

      const registration =
        await navigator
          .serviceWorker
          .ready

      let subscription =
        await registration
          .pushManager
          .getSubscription()

      if (!subscription) {
        subscription =
          await registration
            .pushManager
            .subscribe({
              userVisibleOnly: true,

              applicationServerKey:
                urlBase64ToUint8Array(
                  publicKey,
                ),
            })
      }

      await savePushSubscription(
        subscription,
      )

      await refreshState()

      toast({
        type: 'success',

        title:
          'Notifications activées',

        message:
          'Cet appareil peut maintenant '
          + 'recevoir les alertes OpenCoach.',
      })
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Activation impossible',

        message:
          reason instanceof Error
            ? reason.message
            : (
                'Impossible d’activer '
                + 'les notifications.'
              ),
      })

      await refreshState()
    } finally {
      setBusy(false)
    }
  }


  async function disableNotifications() {
    setBusy(true)

    try {
      const registration =
        await navigator
          .serviceWorker
          .ready

      const subscription =
        await registration
          .pushManager
          .getSubscription()

      if (subscription) {
        await deletePushSubscription(
          subscription.endpoint,
        )

        await subscription
          .unsubscribe()
      }

      setEndpoint(null)
      setDevices([])
      setState('disabled')

      toast({
        type: 'success',

        title:
          'Notifications désactivées',

        message:
          'Cet appareil ne recevra '
          + 'plus les alertes OpenCoach.',
      })
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Désactivation impossible',

        message:
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de désactiver '
                + 'les notifications.'
              ),
      })
    } finally {
      setBusy(false)
    }
  }


  async function confirmDeleteDevice() {
    if (
      !deviceToDelete
      || deviceToDelete.current
    ) {
      return
    }

    setDeletingDevice(true)

    try {
      await deletePushDevice(
        deviceToDelete.id,
      )

      setDevices(currentDevices =>
        currentDevices.filter(
          device =>
            device.id
            !== deviceToDelete.id,
        ),
      )

      toast({
        type: 'success',

        title:
          'Appareil supprimé',

        message:
          (
            deviceToDelete.device_name
            + ' ne recevra plus '
            + 'les notifications OpenCoach.'
          ),
      })

      setDeviceToDelete(null)
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Suppression impossible',

        message:
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de supprimer '
                + 'cet appareil.'
              ),
      })
    } finally {
      setDeletingDevice(false)
    }
  }


  async function savePreferences(
    next: PushPreferences,
  ) {
    if (!endpoint) {
      return
    }

    const previous =
      preferences

    setPreferences(next)

    try {
      await updatePushPreferences(
        endpoint,
        next,
      )
    } catch (reason) {
      setPreferences(previous)

      toast({
        type: 'error',

        title:
          'Enregistrement impossible',

        message:
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de modifier '
                + 'les préférences.'
              ),
      })
    }
  }


  const enabled =
    state === 'enabled'

  const activeCount =
    countActivePreferences(
      preferences,
    )


  if (state === 'loading') {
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
              bg-emerald-500/[0.05]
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
                  bg-emerald-50
                  text-emerald-600
                  dark:bg-emerald-500/[0.08]
                  dark:text-emerald-400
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
                      dark:text-white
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
                    text-[10px]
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
                  text-[9.5px]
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
                  bg-emerald-600
                  px-3
                  text-[10px]
                  font-semibold
                  text-white
                  transition
                  hover:bg-emerald-700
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
            grid-cols-2
            border-t
            border-[var(--oc-border)]
            dark:border-white/[0.06]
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

          <SummaryMetric
            label="Alertes actives"
            value={
              enabled
                ? String(
                    activeCount,
                  )
                : '0'
            }
          />
        </div>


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
            Les notifications Push ne
            sont pas disponibles sur
            cet appareil.
          </StateMessage>
        )}
      </section>


      {/* =================================================
          EVENTS
          ================================================= */}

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


      {/* =================================================
          DEVICES
          ================================================= */}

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

      {deviceToDelete && (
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
      )}
    </div>
  )
}
