/**
 * Page à rubriques, commune aux Réglages et à l'Administration.
 *
 * - PC : menu groupé à gauche, rubrique à droite.
 * - Mobile : liste de toutes les rubriques ; on en touche une pour l'ouvrir,
 *   puis « retour » (bouton ou geste du téléphone) ramène à la liste.
 *
 * La rubrique ouverte est dans l'adresse (`?section=coros`).
 */

import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { useIsDesktop } from '../../core/layout/useIsDesktop'

import { PageHeader } from './PageHeader'


export interface HubSection<Id extends string = string> {
  id: Id
  label: string
  description: string
  group: string
  icon: LucideIcon
  /** Nombre de choses qui attendent dans la rubrique (pastille du menu). */
  badge?: number
}

function Badge({ count }: { count?: number }) {
  if (!count) return null
  return (
    <span className="shrink-0 rounded-full bg-[var(--oc-accent-solid)] px-1.5 text-[13px] font-bold leading-5 text-white tabular-nums" aria-label={`${count} à traiter`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

const CARD = 'overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] shadow-[0_1px_2px_rgba(15,23,42,0.025)]'


function sectionFromAddress(): string | null {
  return new URLSearchParams(window.location.search).get('section')
}


function useSectionAddress() {
  const [section, setSection] = useState(sectionFromAddress)

  useEffect(() => {
    const update = () => setSection(sectionFromAddress())
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])

  function open(id: string, keepInHistory: boolean) {
    const address = `${window.location.pathname}?section=${encodeURIComponent(id)}`
    if (keepInHistory) window.history.pushState({ fromHub: true }, '', address)
    else window.history.replaceState(null, '', address)
    setSection(id)
  }

  function close() {
    // Ouverte depuis la liste : vrai retour, sinon la liste s'empilerait.
    if ((window.history.state as { fromHub?: boolean } | null)?.fromHub) {
      window.history.back()
      return
    }
    window.history.replaceState(null, '', window.location.pathname)
    setSection(null)
  }

  return { section, open, close }
}


function groupSections<Id extends string>(sections: HubSection<Id>[]) {
  const groups: { name: string, sections: HubSection<Id>[] }[] = []
  for (const section of sections) {
    const last = groups.at(-1)
    if (last?.name === section.group) last.sections.push(section)
    else groups.push({ name: section.group, sections: [section] })
  }
  return groups
}


export function SectionHub<Id extends string>({
  eyebrow,
  title,
  description,
  sections,
  renderSection,
}: {
  eyebrow: string
  title: string
  description: string
  sections: HubSection<Id>[]
  renderSection: (id: Id) => ReactNode
}) {
  const desktop = useIsDesktop()
  const { section, open, close } = useSectionAddress()

  const selected = sections.find(item => item.id === section)
  const current = selected ?? (desktop ? sections[0] : undefined)
  const groups = groupSections(sections)
  const currentId = current?.id

  // Chaque écran mobile (liste ou rubrique) s'ouvre en haut.
  useEffect(() => {
    if (!desktop) window.scrollTo({ top: 0 })
  }, [desktop, currentId])

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1380px] px-3 py-4 sm:px-5 lg:px-5 lg:py-[18px]">
        {(desktop || !current) && (
          <PageHeader eyebrow={eyebrow} title={title} description={description} />
        )}

        {!desktop && !current && (
          <nav aria-label={`Rubriques : ${title}`} className="space-y-5">
            {groups.map(group => (
              <div key={group.name}>
                <h2 className="mb-2 px-1 text-[14px] font-semibold text-[var(--oc-muted)]">{group.name}</h2>
                <ul className={`${CARD} divide-y divide-[var(--oc-border)]`}>
                  {group.sections.map(item => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => open(item.id, true)}
                        className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left transition active:bg-[var(--oc-surface-hover)]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                          <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-semibold text-[var(--oc-text)]">{item.label}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-[var(--oc-muted)]">{item.description}</span>
                        </span>
                        <Badge count={item.badge} />
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        )}

        {!desktop && current && (
          <button
            type="button"
            onClick={close}
            className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 pr-3 text-[16px] font-semibold text-[var(--oc-accent)]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            {title}
          </button>
        )}

        {current && (
          <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
            {desktop && (
              <aside className={`${CARD} self-start p-2`}>
                <nav aria-label={`Rubriques : ${title}`}>
                  {groups.map(group => (
                    <div key={group.name} className="mt-3 first:mt-1">
                      <p className="mb-1 px-2 text-[13px] font-bold text-[var(--oc-muted-soft)] dark:text-[var(--oc-text-secondary)]">
                        {group.name}
                      </p>
                      {group.sections.map(item => {
                        const active = item.id === current.id
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => open(item.id, false)}
                            className={`flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[13px] font-semibold transition ${
                              active
                                ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                                : 'text-[var(--oc-muted)] hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-text)]'
                            }`}
                          >
                            <item.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                            <Badge count={item.badge} />
                            <ChevronRight className={`h-3 w-3 shrink-0 ${active ? '' : 'text-[var(--oc-muted-soft)]'}`} aria-hidden="true" />
                          </button>
                        )
                      })}
                    </div>
                  ))}
                </nav>
              </aside>
            )}

            <section aria-label={current.label} className={`${CARD} min-w-0`}>
              <div className="flex items-start gap-3 border-b border-[var(--oc-border)] px-4 py-3.5 sm:px-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                  <current.icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="oc-page-eyebrow">{current.group}</p>
                  <h2 className="mt-0.5 oc-type-card-title">{current.label}</h2>
                  <p className="mt-1 oc-type-secondary">{current.description}</p>
                </div>
              </div>
              <div className="settings-hub-content p-3 sm:p-4">{renderSection(current.id)}</div>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}
