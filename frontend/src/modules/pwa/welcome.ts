/**
 * Écran de bienvenue (première connexion sur un appareil) : installer l'application,
 * activer les notifications. Règles pures, l'écran est dans `WelcomeGuide.tsx`.
 */

export const WELCOME_DONE_KEY = 'opencoach.welcome.done'
/** Rouvrir l'écran (Documentation → OpenCoach sur ton téléphone). */
export const OPEN_WELCOME_EVENT = 'opencoach:open-welcome'

export type WelcomeStep = 'install' | 'notifications' | 'ready'

export interface DeviceState {
  installed: boolean
  /** Android ou Chrome : fenêtre d'installation disponible. */
  canPrompt: boolean
  ios: boolean
  android: boolean
  notificationsSupported: boolean
  notificationsOn: boolean
  notificationsDenied: boolean
}

/** Étapes encore utiles sur cet appareil ; « ready » termine toujours. */
export function welcomeSteps(device: DeviceState): WelcomeStep[] {
  const steps: WelcomeStep[] = []
  if (!device.installed && (device.canPrompt || device.ios || device.android)) steps.push('install')
  // iPhone dans Safari : pas de notifications avant l'installation, l'étape l'explique.
  const notifications = device.ios && !device.installed ? true : device.notificationsSupported && !device.notificationsOn
  if (notifications) steps.push('notifications')
  steps.push('ready')
  return steps
}

/** Rien à faire : pas d'écran du tout. */
export function nothingToDo(device: DeviceState): boolean {
  return welcomeSteps(device).length === 1
}

export function welcomeDone(storage: Pick<Storage, 'getItem'> = window.localStorage): boolean {
  try {
    return storage.getItem(WELCOME_DONE_KEY) !== null
  } catch {
    return true
  }
}

export function markWelcomeDone(storage: Pick<Storage, 'setItem'> = window.localStorage): void {
  try {
    storage.setItem(WELCOME_DONE_KEY, new Date().toISOString())
  } catch {
    // Stockage indisponible : l'écran reviendra, sans gravité.
  }
}

export function isAndroid(userAgent: string = navigator.userAgent): boolean {
  return /Android/i.test(userAgent)
}

export function isIos(nav: Navigator = navigator): boolean {
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.userAgent.includes('Macintosh') && nav.maxTouchPoints > 1)
}

export function isInstalled(
  nav: Navigator & { standalone?: boolean } = navigator,
  matchMedia: (query: string) => { matches: boolean } = window.matchMedia.bind(window),
): boolean {
  return nav.standalone === true || matchMedia('(display-mode: standalone)').matches
}
