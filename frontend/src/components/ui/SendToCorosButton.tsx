/**
 * « Envoyer vers COROS » : range un parcours dans l'application COROS, d'où
 * l'athlète le synchronise sur sa montre. Caché si COROS n'est pas connecté.
 */

import { Watch } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchCorosConnection } from '../../core/integrations/coros'
import { useToast } from './ToastProvider'


export function SendToCorosButton({ send, disabled = false, className = '', short = false }: {
  send: () => Promise<void>
  disabled?: boolean
  className?: string
  /** Bouton « COROS » seulement, quand la place manque. */
  short?: boolean
}) {
  const { toast } = useToast()
  const [connected, setConnected] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let active = true
    fetchCorosConnection()
      .then(connection => { if (active) setConnected(connection.connected && connection.enabled) })
      .catch(() => { if (active) setConnected(false) })
    return () => { active = false }
  }, [])

  if (!connected) return null

  async function run() {
    setSending(true)
    try {
      await send()
      toast({
        type: 'success',
        title: 'Parcours envoyé à COROS',
        message: 'Il apparaît dans « Parcours » de l’application COROS d’ici quelques minutes. Synchronise ensuite ta montre.',
      })
    } catch (reason) {
      toast({ type: 'error', title: 'Parcours non envoyé', message: reason instanceof Error ? reason.message : 'Envoi à COROS impossible.', actionLabel: 'Réessayer', onAction: () => void run() })
    } finally {
      setSending(false)
    }
  }

  return (
    <button type="button" aria-label={short ? 'Envoyer vers COROS' : undefined} className={className} disabled={disabled || sending} onClick={() => void run()}>
      <Watch className="h-4 w-4" aria-hidden="true" />
      {sending ? (short ? 'Envoi…' : 'Envoi à COROS…') : short ? 'COROS' : 'Envoyer vers COROS'}
    </button>
  )
}
