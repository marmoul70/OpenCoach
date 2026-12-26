/**
 * Bulles à relire tout de suite : sans ces signaux, une bulle restait allumée
 * jusqu'au changement de page ou au rafraîchissement.
 */

/** Compteurs de l'Administration (messages à lire, demandes d'invitation, journal). */
export const ADMIN_COUNTS_EVENT = 'opencoach:admin-counts-changed'
/** Notifications non lues (bulle de l'avatar, icône de l'application). */
export const NOTIFICATIONS_EVENT = 'opencoach:notifications-updated'

export function notifyAdminCounts(): void {
  window.dispatchEvent(new Event(ADMIN_COUNTS_EVENT))
}

export function notifyNotifications(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_EVENT))
}

/** Après une action qui change un compteur : relit les bulles, même si l'action échoue à moitié. */
export async function thenRefreshBadges<T>(work: Promise<T>, { notifications = false } = {}): Promise<T> {
  try {
    return await work
  } finally {
    notifyAdminCounts()
    if (notifications) notifyNotifications()
  }
}
