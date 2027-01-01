/**
 * Menu d'actions sous un bouton « Options » : groupes séparés par un trait,
 * une icône et une phrase par action. Exception voulue par l'athlète à la
 * règle « rien ne se déplie » (2026-12-15) : il ne contient que des actions,
 * jamais de contenu ; une action qui demande des détails ouvre un panneau.
 */

import { MoreHorizontal } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'


export interface ActionMenuItem {
  key: string
  label: string
  description?: string
  icon: ReactNode
  onSelect: () => void
  disabled?: boolean
}

export interface ActionMenuGroup {
  label?: string
  items: ActionMenuItem[]
}


export function ActionMenu({ groups, label = 'Options', ariaLabel, compact = false, primary = false, night = false, icon }: {
  groups: ActionMenuGroup[]
  label?: string
  ariaLabel?: string
  /** Bouton réduit à l'icône (lignes d'un tableau) ; `ariaLabel` obligatoire. */
  compact?: boolean
  /** Bouton principal en cobalt (ex. « Nouveau parcours »). */
  primary?: boolean
  /** Sur une carte foncée, le bouton principal est blanc. */
  night?: boolean
  /** Icône du bouton à la place des trois points. */
  icon?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const button = useRef<HTMLButtonElement | null>(null)
  const menu = useRef<HTMLDivElement | null>(null)
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  const shown = groups.filter(group => group.items.length > 0)

  // Le menu est posé au-dessus de la page (une carte peut couper ce qui dépasse) :
  // sous le bouton, au-dessus s'il manque de place en bas (barre d'onglets du téléphone).
  useLayoutEffect(() => {
    if (!open) {
      setPlace({ visibility: 'hidden' })
      return
    }
    let scrolled = false
    function measure(): void {
      const anchor = button.current?.getBoundingClientRect()
      const height = menu.current?.offsetHeight ?? 0
      if (!anchor) return
      const margin = 12
      const bottomBar = window.matchMedia?.('(min-width: 1024px)').matches ? 0 : 88
      const below = window.innerHeight - bottomBar - anchor.bottom - margin
      const above = anchor.top - margin
      // Ni en dessous ni au-dessus : la page remonte une fois pour lui faire de la place.
      if (height > below && height > above && !scrolled && anchor.top > 96) {
        scrolled = true
        window.scrollBy({ top: anchor.top - 88 })
        return measure()
      }
      const width = Math.min(340, window.innerWidth - 2 * 16)
      const left = Math.max(16, Math.min(anchor.right - width, window.innerWidth - width - 16))
      if (height <= below || below >= above) {
        setPlace({ top: anchor.bottom + 8, left, width, maxHeight: Math.max(below, 200) })
      } else {
        setPlace({ bottom: window.innerHeight - anchor.top + 8, left, width, maxHeight: above })
      }
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
      if (items.length === 0) return
      event.preventDefault()
      const at = items.indexOf(document.activeElement as HTMLButtonElement)
      const next = event.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length
      items[next].focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (shown.length === 0) return null

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen(current => !current)}
        className={primary
          ? `inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[14px] font-bold transition active:scale-[0.96] ${night ? 'bg-white text-[var(--oc-nav-bg)] hover:bg-[var(--oc-night-text-2)]' : 'bg-[var(--oc-accent-solid)] text-white hover:bg-[var(--oc-accent-solid-hover)]'}`
          : compact
          ? `inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--oc-muted)] transition hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-text)] ${open ? 'bg-[var(--oc-surface-muted)] text-[var(--oc-text)]' : ''}`
          : `inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] px-3.5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] active:scale-[0.96] ${open ? 'bg-[var(--oc-surface-muted)]' : 'bg-[var(--oc-surface)]'}`}
      >
        {icon ?? <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />}
        {!compact && label}
      </button>

      {open && createPortal(
        <>
          {/* Toucher à côté ferme le menu ; voile léger sur téléphone. */}
          <div className="fixed inset-0 z-[90] bg-[rgba(14,17,19,0.18)] lg:bg-transparent" aria-hidden="true" onClick={() => setOpen(false)} />
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={ariaLabel ?? label}
            style={place}
            className="fixed z-[91] overflow-y-auto overscroll-contain rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface-raised,var(--oc-surface))] p-1.5 shadow-[0_18px_40px_rgba(14,17,19,0.18)]"
          >
            {shown.map((group, index) => (
              <div key={group.label ?? index} role="group" aria-label={group.label}>
                {index > 0 && <div className="mx-1 my-1.5 h-px bg-[var(--oc-border)]" />}
                {group.label && <p className="px-2.5 pb-1 pt-2 text-[13px] font-semibold text-[var(--oc-muted)]">{group.label}</p>}
                {group.items.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false)
                      item.onSelect()
                    }}
                    className="flex min-h-[52px] w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-muted)] focus-visible:bg-[var(--oc-surface-muted)] focus-visible:outline-none disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <span className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] ${item.disabled ? 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[15px] font-semibold leading-tight ${item.disabled ? 'text-[var(--oc-muted)]' : ''}`}>{item.label}</span>
                      {item.description && <span className="mt-0.5 block text-[13px] leading-snug text-[var(--oc-muted)]">{item.description}</span>}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>,
        document.body,
      )}
    </div>
  )
}
