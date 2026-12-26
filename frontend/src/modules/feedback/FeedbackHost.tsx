/**
 * Panneau « Un problème ou une idée », monté une fois : ouvert par le
 * panneau du profil (`openFeedback`) ou par l'adresse `?feedback=1`
 * (notification d'une réponse).
 */

import { useEffect, useState } from 'react'

import { FeedbackPanel } from './FeedbackPanel'
import { OPEN_FEEDBACK_EVENT } from './feedbackApi'

function askedByAddress(): boolean {
  return new URLSearchParams(window.location.search).get('feedback') === '1'
}

function forgetAddress(): void {
  const params = new URLSearchParams(window.location.search)
  params.delete('feedback')
  const query = params.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
}

export function FeedbackHost() {
  const [open, setOpen] = useState(askedByAddress)
  const [page, setPage] = useState(window.location.pathname)

  useEffect(() => {
    if (open && askedByAddress()) forgetAddress()
  }, [open])

  useEffect(() => {
    const show = () => {
      setPage(window.location.pathname)
      setOpen(true)
    }
    const onAddress = () => { if (askedByAddress()) show() }
    window.addEventListener(OPEN_FEEDBACK_EVENT, show)
    window.addEventListener('popstate', onAddress)
    return () => {
      window.removeEventListener(OPEN_FEEDBACK_EVENT, show)
      window.removeEventListener('popstate', onAddress)
    }
  }, [])

  return <FeedbackPanel open={open} page={page} onClose={() => setOpen(false)} />
}
