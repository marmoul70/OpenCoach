/** Envoi d'un parcours à COROS : connexion, envoi en cours, messages. Partagé par le bouton et les menus. */

import { useCallback, useEffect, useState } from 'react'

import { fetchCorosConnection } from '../../core/integrations/coros'
import { useToast } from './ToastProvider'

export function useSendRouteToCoros(send: () => Promise<void>) {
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

  const run = useCallback(async function run(): Promise<void> {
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
  }, [send, toast])

  return { connected, sending, run }
}
