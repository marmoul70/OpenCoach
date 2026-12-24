/**
 * Abonner cet appareil aux notifications : demande du téléphone, abonnement Web Push,
 * enregistrement sur le serveur. Partagé par l'écran de bienvenue et Réglages → Notifications.
 */

import { fetchPushPublicKey, savePushSubscription, urlBase64ToUint8Array } from './pushApi'

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
}

/** Vrai si cet appareil est déjà abonné (permission donnée et abonnement présent). */
export async function isSubscribed(): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false
  try {
    const registration = await navigator.serviceWorker.ready
    return (await registration.pushManager.getSubscription()) !== null
  } catch {
    return false
  }
}

/**
 * À appeler directement depuis un toucher (iPhone : la demande doit suivre un geste).
 * Rend la réponse du téléphone ; lève une erreur si l'abonnement échoue.
 */
export async function subscribeThisDevice(): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission
  const publicKey = await fetchPushPublicKey()
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) })
  await savePushSubscription(subscription)
  return permission
}
