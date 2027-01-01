import {
  useEffect,
  useState,
} from 'react'

import {
  AlertTriangle,
  ChevronRight,
} from 'lucide-react'

import {
  fetchCorosConnection,
} from '../../core/integrations/coros'

import type {
  CorosConnection,
} from '../../core/integrations/coros'

import {
  syncHealthMessage,
} from './syncHealth'


export function SyncHealthBanner() {
  const [connection, setConnection] = useState<CorosConnection | null>(null)

  useEffect(() => {
    let cancelled = false

    fetchCorosConnection()
      .then((result) => {
        if (!cancelled) {
          setConnection(result)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConnection(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const message = syncHealthMessage(connection)

  if (!message) {
    return null
  }

  return (
    <a
      href="/settings"
      role="alert"
      className="
        mb-4
        flex items-center gap-3
        rounded-[12px]
        border
        border-[var(--oc-danger)]/30
        bg-[var(--oc-danger-soft)]
        px-4 py-3
        text-[13px]
        text-[var(--oc-text)]
      "
    >
      <AlertTriangle
        size={16}
        aria-hidden="true"
        className="shrink-0 text-[var(--oc-danger)]"
      />
      <span className="flex-1">
        <span className="font-semibold">{message}</span>
        {' '}
        <span className="text-[var(--oc-text-secondary)]">
          Ouvre Réglages → COROS pour relancer.
        </span>
      </span>
      <ChevronRight
        size={15}
        aria-hidden="true"
        className="shrink-0 text-[var(--oc-muted)]"
      />
    </a>
  )
}
