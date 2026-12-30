/**
 * Recherche globale dans un panneau latéral : un mot ou une date, cherché partout (sorties, séances, courses,
 * documents, parcours, matériel, nutrition, rappels, dépenses, bibliothèque, exercices, pages et documentation),
 * rangé par catégorie. Un résultat touché ouvre sa page.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, BellRing, BookOpen, Dumbbell, CalendarDays, ChevronRight, CircleHelp, Flag, FolderLock, LayoutGrid, Map as MapIcon, History, Search, ShoppingBag, Utensils, Wallet, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { SidePanel } from '../../components/ui/SidePanel'
import { useKeyboardArea } from '../coachIa/useKeyboardInset'
import { searchHelp, searchPages } from './localSearch'
import { fetchSearch, goTo, shortDate, type SearchCategory, type SearchHit } from './searchApi'
import { forgetSearches, highlightParts, orderCategories, recentSearches, rememberSearch } from './searchRanking'
import { LoadingLines } from '../../components/feedback/Skeletons'
import { ErrorText } from '../../components/ui/ErrorText'

const ICONS: Record<string, LucideIcon> = {
  pages: LayoutGrid,
  activities: Activity,
  sessions: CalendarDays,
  races: Flag,
  routes: MapIcon,
  equipment: ShoppingBag,
  nutrition: Utensils,
  reminders: BellRing,
  budget: Wallet,
  documents: FolderLock,
  library: BookOpen,
  exercises: Dumbbell,
  help: CircleHelp,
}

const EXAMPLES = ['trail', '23/12', 'décembre 2026', 'hier', 'seuil', 'gel']

function Highlighted({ text, query }: { text: string, query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, index) => part.match
        ? <mark key={index} className="rounded-[3px] bg-[var(--oc-accent-soft)] px-[1px] text-[var(--oc-accent)]">{part.text}</mark>
        : <span key={index}>{part.text}</span>)}
    </>
  )
}

function HitButton({ hit, query, onOpen }: { hit: SearchHit, query: string, onOpen: (path: string) => void }) {
  const details = [hit.date ? shortDate(hit.date) : null, hit.subtitle].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      onClick={() => onOpen(hit.path)}
      aria-label={[hit.title, details].filter(Boolean).join(', ')}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)]"
    >
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]"><Highlighted text={hit.title} query={query} /></span>
        {details && <span className="block truncate text-[13px] text-[var(--oc-muted)]">{details}</span>}
      </span>
      <ChevronRight className="h-4 w-4 text-[var(--oc-muted)]" aria-hidden />
    </button>
  )
}

function CategoryBlock({ category, query, onOpen, onMore }: { category: SearchCategory, query: string, onOpen: (path: string) => void, onMore: () => void }) {
  const Icon = ICONS[category.key] ?? Search
  return (
    <section aria-label={category.label}>
      <h3 className="mb-1.5 flex items-center gap-2 text-[13px] font-bold text-[var(--oc-text)]">
        <Icon className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden />
        {category.label}
        <span className="font-semibold text-[var(--oc-muted)]">{category.total}</span>
      </h3>
      <div className="divide-y divide-[var(--oc-border)] overflow-hidden rounded-[12px] border border-[var(--oc-border)]">
        {category.items.map(hit => <HitButton key={`${hit.path}-${hit.title}-${hit.date}`} hit={hit} query={query} onOpen={onOpen} />)}
        {category.total > category.items.length && (
          <button type="button" onClick={onMore} className="w-full px-3 py-2.5 text-left text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-surface-hover)]">
            Voir les {category.total} résultats
          </button>
        )}
      </div>
    </section>
  )
}

export function SearchPanel({ open, onClose, isAdmin }: { open: boolean, onClose: () => void, isAdmin: boolean }) {
  const [query, setQuery] = useState('')
  const [remote, setRemote] = useState<SearchCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [more, setMore] = useState<SearchCategory | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useKeyboardArea(open && focused)
  const trimmed = query.trim()

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (trimmed.length < 2) { setRemote([]); setError(null); setLoading(false); return }
    const controller = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      fetchSearch(trimmed, controller.signal)
        .then(categories => { setRemote(categories); setError(null) })
        .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Recherche indisponible.') })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 250)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [trimmed])

  const categories = useMemo(() => trimmed.length < 2 ? [] : orderCategories([
    ...searchPages(trimmed, isAdmin),
    ...remote,
    ...searchHelp(trimmed, isAdmin),
  ]), [trimmed, remote, isAdmin])
  const [recent, setRecent] = useState<string[]>([])
  // Chaque ouverture repart d'un champ vide, avec les dernières recherches.
  useEffect(() => { if (open) { setQuery(''); setRecent(recentSearches()) } }, [open])

  const openPath = (path: string) => {
    rememberSearch(trimmed)
    setMore(null)
    onClose()
    goTo(path)
  }

  const showMore = (category: SearchCategory) => {
    if (category.key === 'pages' || category.key === 'help') {
      const all = (category.key === 'pages' ? searchPages : searchHelp)(trimmed, isAdmin, 50)[0]
      setMore(all ?? category)
      return
    }
    setMore({ ...category, items: [] })
    fetchSearch(trimmed, undefined, 50)
      .then(found => setMore(found.find(item => item.key === category.key) ?? category))
      .catch(() => setMore(category))
  }

  return (
    <SidePanel placement="right" open={open} onClose={onClose} title="Rechercher" eyebrow="Partout" fitTo={keyboard} focusesItself>
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Un mot ou une date"
            aria-label="Rechercher partout"
            className="w-full appearance-none rounded-[12px] border border-[var(--oc-border-strong)] [&::-webkit-search-cancel-button]:hidden bg-[var(--oc-surface)] py-2.5 pl-9 pr-10 text-[16px] text-[var(--oc-text)] outline-none focus:border-[var(--oc-accent)]"
          />
          {query && (
            <button type="button" aria-label="Effacer" onClick={() => { setQuery(''); inputRef.current?.focus() }} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-2 text-[var(--oc-muted)]">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {trimmed.length < 2 && recent.length > 0 && (
          <section aria-label="Dernières recherches">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[13px] font-bold text-[var(--oc-text)]">
                <History className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden />
                Dernières recherches
              </h3>
              <button type="button" onClick={() => { forgetSearches(); setRecent([]) }} className="oc-tap text-[13px] font-semibold text-[var(--oc-accent)]">Effacer</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recent.map(item => (
                <button key={item} type="button" onClick={() => setQuery(item)} className="rounded-full bg-[var(--oc-accent-soft)] px-3 py-1.5 text-[13px] font-semibold text-[var(--oc-accent)]">
                  {item}
                </button>
              ))}
            </div>
          </section>
        )}

        {trimmed.length < 2 && (
          <div>
            <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
              Documents, sorties, séances, courses, parcours, matériel, nutrition, rappels, dépenses, bibliothèque, pages et
              documentation. Une date s’écrit comme tu veux : « 23/12 », « 23 décembre », « décembre 2026 », « hier ».
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map(example => (
                <button key={example} type="button" onClick={() => setQuery(example)} className="rounded-full border border-[var(--oc-border)] px-3 py-1.5 text-[13px] font-semibold text-[var(--oc-text)]">
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        {trimmed.length >= 2 && loading && !categories.length && <p className="text-[13px] text-[var(--oc-muted)]">Recherche…</p>}
        {error && <ErrorText>{error}</ErrorText>}
        {trimmed.length >= 2 && !loading && !error && !categories.length && (
          <p className="text-[14px] text-[var(--oc-muted)]">Rien trouvé pour « {trimmed} ».</p>
        )}
        {categories.map(category => (
          <CategoryBlock key={category.key} category={category} query={trimmed} onOpen={openPath} onMore={() => showMore(category)} />
        ))}
      </div>

      {more && (
        <PagePanel title={more.label} eyebrow={`« ${trimmed} »`} onClose={() => setMore(null)}>
          {more.items.length
            ? <div className="divide-y divide-[var(--oc-border)] overflow-hidden rounded-[12px] border border-[var(--oc-border)]">
                {more.items.map(hit => <HitButton key={`${hit.path}-${hit.title}-${hit.date}`} hit={hit} query={trimmed} onOpen={openPath} />)}
              </div>
            : <LoadingLines />}
          {more.total > more.items.length && more.items.length > 0 && (
            <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Les {more.items.length} premiers sur {more.total} : précise ta recherche pour trouver le reste.</p>
          )}
        </PagePanel>
      )}
    </SidePanel>
  )
}
