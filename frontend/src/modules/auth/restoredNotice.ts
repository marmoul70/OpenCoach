/** Posé juste avant le rechargement qui suit une restauration, lu une fois par l'écran de connexion. */
export const RESTORED_KEY = 'opencoach.restored'

export function takeRestoredNotice(): boolean {
  try {
    const restored = sessionStorage.getItem(RESTORED_KEY) === '1'
    sessionStorage.removeItem(RESTORED_KEY)
    return restored
  } catch {
    return false
  }
}
