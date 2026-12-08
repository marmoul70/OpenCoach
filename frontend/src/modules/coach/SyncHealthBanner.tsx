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
        border-red-200
        bg-red-50/70
        px-4 py-3
        text-[13px]
        text-[var(--oc-text)]
        dark:border-red-500/30
        dark:bg-red-500/10
      "
    >
      <AlertTriangle
        size={16}
        aria-hidden="true"
        className="shrink-0 text-red-600 dark:text-red-400"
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
