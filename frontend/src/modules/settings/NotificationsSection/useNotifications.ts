import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  deletePushDevice,
  deletePushSubscription,
  fetchPushDevices,
  fetchPushPreferences,
  fetchPushPublicKey,
  savePushSubscription,
  updatePushPreferences,
  urlBase64ToUint8Array,
} from '../../pwa/pushApi'

import type {
  PushDevice,
  PushPreferences,
} from '../../pwa/pushApi'

import {
  DEFAULT_PREFERENCES,
  countActivePreferences,
} from './utils'

import type {
  NotificationState,
} from './utils'


/**
 * État et actions des notifications push de cet appareil :
 * abonnement, appareils enregistrés et préférences par événement.
 */
export function useNotifications() {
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

  return {
    state,
    busy,
    endpoint,
    devices,
    preferences,
    deviceToDelete,
    setDeviceToDelete,
    deletingDevice,
    enableNotifications,
    disableNotifications,
    confirmDeleteDevice,
    savePreferences,
    enabled,
    activeCount,
  }
}


export type NotificationsState =
  ReturnType<typeof useNotifications>
