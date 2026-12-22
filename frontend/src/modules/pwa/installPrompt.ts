/**
 * Proposition d'installation : Android (Chrome, Edge…) donne un événement
 * `beforeinstallprompt` qu'on garde pour l'offrir dans le panneau du profil ;
 * l'iPhone n'en a pas, on explique le geste (Partager → Sur l'écran d'accueil).
 */

import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()

function publish(next: InstallEvent | null) {
  deferred = next
  listeners.forEach(listener => listener())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    publish(event as InstallEvent)
  })
  window.addEventListener('appinstalled', () => publish(null))
}

export function useInstallPrompt(): (() => Promise<void>) | null {
  const event = useSyncExternalStore(
    listener => { listeners.add(listener); return () => { listeners.delete(listener) } },
    () => deferred,
    () => deferred,
  )
  if (!event) return null
  return async () => {
    await event.prompt()
    await event.userChoice.catch(() => null)
    publish(null)
  }
}
