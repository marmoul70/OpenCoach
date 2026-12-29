/**
 * Bouton « Comment lire ? » d'une carte de Forme et fiche de lecture dans un
 * panneau latéral (rien ne se déplie dans la page).
 */

import { ChevronRight, CircleHelp } from 'lucide-react'
import { useState } from 'react'

import { isOutOfRange, OUT_TEXT, toneWord, type IndicatorTone } from '../../../components/ui/indicatorTone'
import { PagePanel } from '../../../components/ui/DetailPanel'

import { GUIDES, type Guide, type GuideKey } from './guides'

export function HowToRead({ guide }: { guide: GuideKey }) {
  const [open, setOpen] = useState(false)
  const content = GUIDES[guide]
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="oc-tap inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:bg-[var(--oc-accent-soft)]"
      >
        <CircleHelp className="h-4 w-4" aria-hidden="true" />
        Comment lire ?
      </button>
      {open && (
        <PagePanel eyebrow="Comment lire" title={content.title} onClose={() => setOpen(false)}>
          <GuideBody guide={content} />
        </PagePanel>
      )}
    </>
  )
}

const BLOCKS: Array<{ key: 'read' | 'good' | 'watch' | 'todo', title: string, mark: string }> = [
  { key: 'read', title: 'Comment le lire', mark: 'var(--oc-muted)' },
  { key: 'good', title: 'Bon signe', mark: 'var(--oc-accent)' },
  { key: 'watch', title: 'À surveiller', mark: 'var(--oc-zone-4)' },
  { key: 'todo', title: 'Quoi faire', mark: 'var(--oc-text)' },
]

export function GuideBody({ guide, personal }: { guide: Guide, personal?: string | null }) {
  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-[1.55] text-[var(--oc-text)]">{guide.what}</p>
      {personal && (
        <p className="rounded-[14px] bg-[var(--oc-accent-soft)] px-3 py-2.5 text-[14px] leading-[1.5] text-[var(--oc-text)]">
          <span className="font-semibold">Chez toi : </span>{personal}
        </p>
      )}
      {BLOCKS.map(block => (
        <section key={block.key}>
          <h3 className="mb-1.5 text-[14px] font-bold text-[var(--oc-text)]">{block.title}</h3>
          <ul className="space-y-1.5">
            {guide[block.key].map(line => (
              <li key={line} className="flex gap-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: block.mark }} aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {guide.example && (
        <p className="rounded-[14px] border border-[var(--oc-border)] px-3 py-2.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
          <span className="font-semibold text-[var(--oc-text)]">Exemple : </span>{guide.example}
        </p>
      )}
    </div>
  )
}

/** Lignes « Comment lire » d'un panneau : une touche ouvre la fiche, avec la phrase sur tes chiffres. */
/** Une ligne « Comment lire » ; `tone` met en orange la phrase sur tes chiffres hors de la plage. */
export interface GuideItem {
  guide: GuideKey
  personal?: string | null
  tone?: IndicatorTone
}

export function GuideRows({ items }: { items: GuideItem[] }) {
  const [openKey, setOpenKey] = useState<GuideKey | null>(null)
  const current = items.find(item => item.guide === openKey)
  return (
    <>
      <ul className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)]">
        {items.map(item => (
          <li key={item.guide}>
            <button
              type="button"
              onClick={() => setOpenKey(item.guide)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-[var(--oc-surface-muted)]"
            >
              <CircleHelp className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[var(--oc-text)]">{GUIDES[item.guide].title}</span>
                {item.personal && (
                  <span className={`block text-[13px] ${isOutOfRange(item.tone) ? `font-semibold ${OUT_TEXT}` : 'text-[var(--oc-muted)]'}`}>
                    {item.personal}
                    {toneWord(item.tone) && <span className="sr-only"> : {toneWord(item.tone)}</span>}
                  </span>
                )}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <PagePanel eyebrow="Comment lire" title={GUIDES[current.guide].title} onClose={() => setOpenKey(null)}>
          <GuideBody guide={GUIDES[current.guide]} personal={current.personal} />
        </PagePanel>
      )}
    </>
  )
}
