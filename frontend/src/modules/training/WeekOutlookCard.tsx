import {
  useEffect,
  useState,
} from 'react'

import type {
  ReactNode,
} from 'react'

import {
  Bike,
  ClipboardCheck,
  MessageSquareQuote,
  Mountain,
  Star,
} from 'lucide-react'


export interface WeekOutlookItem {
  category: string
  title: string
  message: string
}


const ICONS: Record<string, ReactNode> = {
  key_session: <Star size={14} />,
  long_run: <Mountain size={14} />,
  cross_training: <Bike size={14} />,
  profile: <ClipboardCheck size={14} />,
}


export function WeekOutlookList({
  items,
}: {
  items: WeekOutlookItem[]
}) {
  if (items.length === 0) {
    return null
  }

  return (
    <section
      aria-label="Le mot du coach"
      className="
        mt-3
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        px-4 py-3
      "
    >
      <div
        className="
          mb-2
          flex items-center gap-2
          text-[13px] font-bold
          text-[var(--oc-text)]
        "
      >
        <MessageSquareQuote
          size={15}
          className="text-emerald-600 dark:text-emerald-400"
        />
        Le mot du coach
      </div>

      <ul className="space-y-2">
        {items.map(
          (item) => (
            <li
              key={item.category}
              className="flex items-start gap-2.5"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              >
                {ICONS[item.category] ?? <Star size={14} />}
              </span>
              <p className="text-[12px] leading-[1.55] text-[var(--oc-text-secondary)]">
                <span className="font-semibold text-[var(--oc-text)]">
                  {item.title} :
                </span>
                {' '}
                {item.message}
              </p>
            </li>
          ),
        )}
      </ul>
    </section>
  )
}


/** Lecture de la semaine : séance clé, sortie longue, autres sports. */
export function WeekOutlookCard({
  weekStart,
}: {
  weekStart: string
}) {
  const [items, setItems] = useState<WeekOutlookItem[]>([])

  useEffect(() => {
    let cancelled = false

    fetch(`/api/coach/weeks/${weekStart}/outlook`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { items?: WeekOutlookItem[] } | null) => {
        if (!cancelled) {
          setItems(payload?.items ?? [])
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [weekStart])

  return <WeekOutlookList items={items} />
}
