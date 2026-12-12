/** Onglet Plan : la semaine (/training) ou une séance (/training/<id>). */

import { useEffect, useState } from 'react'

import { SessionPage } from './SessionPage/SessionPage'
import { sessionFromLocation, sessionPath } from './sessionRoute'
import { TrainingWeek } from './TrainingWeek'


export function TrainingPage() {
  const [sessionId, setSessionId] = useState<string | null>(() => sessionFromLocation(window.location))

  useEffect(() => {
    // Ancien lien (?session=…&date=…) : remplacé par l'adresse de la séance.
    const initial = sessionFromLocation(window.location)
    if (initial && window.location.pathname !== sessionPath(initial)) {
      window.history.replaceState(null, '', sessionPath(initial))
    }
    const onPopState = () => setSessionId(sessionFromLocation(window.location))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return sessionId
    ? <SessionPage key={sessionId} sessionId={sessionId} />
    : <TrainingWeek />
}
