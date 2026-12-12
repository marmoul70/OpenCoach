import { sessionPath } from '../training/sessionRoute'
import {
  useEffect,
  useState,
} from 'react'

import {
  ChevronRight,
  ClipboardList,
} from 'lucide-react'


export interface PendingSession {
  id: string
  date: string
  type: string
  title: string
  duration_minutes: number
}


function formatDay(isoDate: string): string {
  return new Date(
    `${isoDate}T12:00:00`,
  ).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}


/**
 * Séances passées restées « prévues ». Rien n'est réglé à la place
 * de l'athlète : chaque ligne ouvre la séance, où il associe sa sortie
 * ou la marque non réalisée.
 */
export function PendingSessionsList({
  sessions,
}: {
  sessions: PendingSession[]
}) {
  if (sessions.length === 0) {
    return null
  }

  return (
    <section
      aria-label="Séances à régler"
      className="
        mb-4
        rounded-[12px]
        border
        border-amber-200
        bg-amber-50/60
        px-4 py-3
        dark:border-amber-500/30
        dark:bg-amber-500/10
      "
    >
      <div
        className="
          flex items-center gap-2
          text-[13px] font-bold
          text-[var(--oc-text)]
        "
      >
        <ClipboardList
          size={15}
          className="text-amber-600 dark:text-amber-400"
        />
        À régler
      </div>

      <p className="mt-1 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
        {sessions.length > 1 ? 'Ces séances passées sont' : 'Cette séance passée est'}
        {' '}
        toujours « prévue ». Associe ta sortie si tu l’as faite, sinon
        marque-la non réalisée : le suivi de ta semaine sera juste.
      </p>

      <ul className="mt-2 space-y-1">
        {sessions.map(
          (session) => (
            <li key={session.id}>
              <a
                href={sessionPath(session.id)}
                className="
                  flex items-center justify-between gap-3
                  rounded-lg
                  px-2 py-1.5
                  text-[13px]
                  text-[var(--oc-text)]
                  hover:bg-amber-100/70
                  dark:hover:bg-amber-500/15
                "
              >
                <span>
                  <span className="font-semibold">{session.title}</span>
                  <span className="text-[var(--oc-muted)]">
                    {' · '}
                    {formatDay(session.date)}
                    {' · '}
                    {session.duration_minutes}
                    {' min'}
                  </span>
                </span>
                <ChevronRight
                  size={15}
                  aria-hidden="true"
                  className="shrink-0 text-[var(--oc-muted)]"
                />
              </a>
            </li>
          ),
        )}
      </ul>
    </section>
  )
}


export function PendingSessionsCard() {
  const [sessions, setSessions] = useState<PendingSession[]>([])

  useEffect(() => {
    let cancelled = false

    fetch('/api/coach/pending-sessions')
      .then((response) => (response.ok ? response.json() : []))
      .then((payload: PendingSession[]) => {
        if (!cancelled) {
          setSessions(Array.isArray(payload) ? payload : [])
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSessions([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return <PendingSessionsList sessions={sessions} />
}
