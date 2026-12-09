/**
 * Badge de l'icône (PWA installée) = nombre de notifications non lues.
 * Il ne s'efface plus à l'ouverture de l'app, seulement quand tout est lu.
 */

type BadgeNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

export async function syncAppBadge(unreadCount: number): Promise<void> {
  const badgeNavigator = navigator as BadgeNavigator
  try {
    if (unreadCount > 0 && typeof badgeNavigator.setAppBadge === 'function') {
      await badgeNavigator.setAppBadge(unreadCount)
    } else if (unreadCount <= 0) {
      if (typeof badgeNavigator.clearAppBadge === 'function') await badgeNavigator.clearAppBadge()
      else if (typeof badgeNavigator.setAppBadge === 'function') await badgeNavigator.setAppBadge(0)
    }
  } catch {
    // Le badge est une amélioration PWA : une erreur ne bloque rien.
  }
}
