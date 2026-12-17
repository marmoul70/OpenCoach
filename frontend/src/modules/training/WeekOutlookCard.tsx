import {
  useEffect,
  useState,
} from 'react'

import type {
  ReactNode,
} from 'react'

import {
  Bike,
  ChevronRight,
  ClipboardCheck,
  MessageSquareQuote,
  Mountain,
  Star,
} from 'lucide-react'

import { PagePanel } from '../../components/ui/DetailPanel'


export interface WeekOutlookItem {
  category: string
  title: string
  message: string
}


const ICONS: Record<string, ReactNode> = {
  key_session: <Star size={16} />,
  long_run: <Mountain size={16} />,
  cross_training: <Bike size={16} />,
  profile: <ClipboardCheck size={16} />,
}


export function WeekOutlookList({
  items,
}: {
  items: WeekOutlookItem[]
}) {
  return (
    <ul className="space-y-4">
      {items.map(item => (
        <li key={item.category} className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-1 shrink-0 text-[var(--oc-accent)]">
            {ICONS[item.category] ?? <Star size={16} />}
          </span>
          <div>
            <p className="text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</p>
            <p className="mt-0.5 text-[15px] leading-[1.55] text-[var(--oc-text-secondary)]">{item.message}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}


/** Début du premier message : « Séance clé : Travail au seuil, jeudi ». */
function outlookSummary(item: WeekOutlookItem): string {
  const [start] = item.message.split(/ : |\. /)
  return `${item.title} : ${start.replace(/\.$/, '')}`
}


/** Lecture de la semaine : séance clé, sortie longue, autres sports. Une ligne, le reste dans un panneau. */
export function WeekOutlookCard({
  weekStart,
}: {
  weekStart: string
}) {
  const [items, setItems] = useState<WeekOutlookItem[]>([])
  const [open, setOpen] = useState(false)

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

  if (items.length === 0) return null

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3.5 text-left transition hover:border-[var(--oc-border-strong)]"
      >
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <MessageSquareQuote size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-[var(--oc-text)]">Le mot du coach</span>
          <span className="line-clamp-2 text-[14px] leading-snug text-[var(--oc-muted)]">{outlookSummary(items[0])}</span>
        </span>
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
      </button>
      {open && (
        <PagePanel eyebrow="Ta semaine" title="Le mot du coach" onClose={() => setOpen(false)}>
          <WeekOutlookList items={items} />
        </PagePanel>
      )}
    </>
  )
}
