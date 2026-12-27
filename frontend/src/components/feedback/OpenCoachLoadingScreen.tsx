/**
 * Écran de chargement (OpenCoach Allure) : la marque « OC » du menu,
 * une barre de progression fine et le message, sur le fond du thème.
 */

interface OpenCoachLoadingScreenProps {
  message?: string
}


export function OpenCoachLoadingScreen({
  message = 'Préparation de ton espace…',
}: OpenCoachLoadingScreenProps) {
  return (
    <main
      className="
        pwa-safe-screen
        flex min-h-[100dvh] items-center justify-center
        bg-[var(--oc-page)] px-6
      "
    >
      <div
        role="status"
        aria-label="Chargement"
        className="flex w-full max-w-[220px] flex-col items-center text-center"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--oc-accent-solid)] text-[17px] font-extrabold tracking-[-0.04em] text-white">
            OC
          </span>
          <span className="text-[22px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">
            OpenCoach
          </span>
        </div>

        <div className="relative mt-7 h-1 w-full overflow-hidden rounded-full bg-[var(--oc-border)]">
          <span className="oc-loading-bar absolute inset-y-0 left-0 w-2/5 rounded-full bg-[var(--oc-accent)]" />
        </div>

        <p className="mt-3 text-[14px] font-medium text-[var(--oc-muted)]">
          {message}
        </p>
      </div>
    </main>
  )
}


/** Chargement d'une page dans l'appli : la barre seule, sans quitter le menu. */
export function PageLoadingIndicator({
  message = 'Chargement de la page…',
}: OpenCoachLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-label={message}
      className="flex min-h-[60vh] items-center justify-center px-6"
    >
      <div className="relative h-1 w-40 overflow-hidden rounded-full bg-[var(--oc-border)]">
        <span className="oc-loading-bar absolute inset-y-0 left-0 w-2/5 rounded-full bg-[var(--oc-accent)]" />
      </div>
    </div>
  )
}


/** Barre de chargement seule, pour une carte ou une section. */
export function LoadingBar() {
  return (
    <span className="relative block h-1 w-32 overflow-hidden rounded-full bg-[var(--oc-border)]" aria-hidden="true">
      <span className="oc-loading-bar absolute inset-y-0 left-0 w-2/5 rounded-full bg-[var(--oc-accent)]" />
    </span>
  )
}
