import { useRef, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'

/** Envoi d'un fichier (PDF ou photo) déclenché depuis un menu. */
export function useFilePicker(send: (file: File) => Promise<void>, onDone: () => void) {
  const { toast } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const element = (
    <input
      ref={input}
      type="file"
      accept="application/pdf,image/png,image/jpeg,image/webp"
      className="hidden"
      onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        setBusy(true)
        send(file)
          .then(() => { toast({ type: 'success', title: 'Fichier enregistré' }); onDone() })
          .catch(reason => toast({ type: 'error', title: 'Envoi impossible', message: reason instanceof Error ? reason.message : undefined }))
          .finally(() => setBusy(false))
      }}
    />
  )
  return { element, busy, pick: () => input.current?.click() }
}
