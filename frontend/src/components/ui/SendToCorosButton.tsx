/**
 * « Envoyer vers COROS » : range un parcours dans l'application COROS, d'où
 * l'athlète le synchronise sur sa montre. Caché si COROS n'est pas connecté.
 */

import { Watch } from 'lucide-react'

import { useSendRouteToCoros } from './useSendRouteToCoros'


export function SendToCorosButton({ send, disabled = false, className = '', short = false }: {
  send: () => Promise<void>
  disabled?: boolean
  className?: string
  /** Bouton « COROS » seulement, quand la place manque. */
  short?: boolean
}) {
  const { connected, sending, run } = useSendRouteToCoros(send)
  if (!connected) return null
  return (
    <button type="button" aria-label={short ? 'Envoyer vers COROS' : undefined} className={className} disabled={disabled || sending} onClick={() => void run()}>
      <Watch className="h-4 w-4" aria-hidden="true" />
      {sending ? (short ? 'Envoi…' : 'Envoi à COROS…') : short ? 'COROS' : 'Envoyer vers COROS'}
    </button>
  )
}
