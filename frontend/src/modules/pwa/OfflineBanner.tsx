/**
 * Bandeau « Hors ligne » : le serveur est injoignable, l'app affiche
 * les dernières données enregistrées sur l'appareil par le service worker.
 */

import { useEffect, useState } from 'react'

import { WifiOff } from 'lucide-react'


function formatCachedAt(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}


export function OfflineBanner() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  const [cachedAt, setCachedAt] = useState<string | null>(null)

  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => {
      setOffline(false)
      setCachedAt(null)
    }
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string, cachedAt?: string | null } | null
      if (data?.type === 'opencoach:offline') {
        setOffline(true)
        if (data.cachedAt) {
          // On garde la donnée la plus ancienne affichée : c'est la limite de fraîcheur.
          setCachedAt(current => (current && current < data.cachedAt! ? current : data.cachedAt!))
        }
      } else if (data?.type === 'opencoach:online') {
        goOnline()
      }
    }

    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
      navigator.serviceWorker?.removeEventListener('message', onMessage)
    }
  }, [])

  if (!offline) return null

  const when = formatCachedAt(cachedAt)

  return (
    <div
      role="status"
      className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-[1180px] items-start gap-2.5 rounded-[12px] border border-[var(--oc-warning)]/40 bg-[var(--oc-warning-soft)] px-3.5 py-2.5 text-[13px] text-[var(--oc-text)] lg:w-[calc(100%-5rem)]"
    >
      <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-warning)]" />
      <p>
        <span className="font-semibold">Hors ligne.</span>{' '}
        {when
          ? `Tu vois les données enregistrées le ${when}.`
          : 'Tu vois les dernières données enregistrées sur cet appareil.'}{' '}
        Les modifications attendront le retour du réseau.
      </p>
    </div>
  )
}
