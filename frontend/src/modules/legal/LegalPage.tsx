/**
 * Confidentialité ou conditions d'utilisation : page publique, sans menu, lisible
 * avant même d'avoir un compte (lien depuis la connexion et la création de compte).
 */

import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Logo } from '../../components/brand/Logo'
import { privacySections, termsSections, type LegalInfo, type LegalSection } from './legalContent'
import { fetchLegal } from './legalApi'
import { LEGAL_PATHS, type LegalPageKind } from './legalRoute'

const TITLES: Record<LegalPageKind, string> = {
  privacy: 'Confidentialité',
  terms: 'Conditions d’utilisation',
}

const EMPTY: LegalInfo = { controller_name: '', contact_email: '', version: 1, updated_on: '' }

function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return ''
  return new Date(year, month - 1, day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-6">
      {sections.map(section => (
        <section key={section.title}>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{section.title}</h2>
          {section.paragraphs?.map(text => (
            <p key={text} className="mt-2 text-[15px] leading-[1.6] text-[var(--oc-text)]">{text}</p>
          ))}
          {section.items && (
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.55] text-[var(--oc-text)]">
              {section.items.map(text => <li key={text}>{text}</li>)}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}

export function LegalPage({ kind }: { kind: LegalPageKind }) {
  const [info, setInfo] = useState<LegalInfo>(EMPTY)
  useEffect(() => {
    document.title = `${TITLES[kind]} · OpenCoach`
    let alive = true
    fetchLegal().then(value => { if (alive) setInfo(value) }).catch(() => undefined)
    return () => { alive = false }
  }, [kind])
  const other: LegalPageKind = kind === 'privacy' ? 'terms' : 'privacy'
  const sections = kind === 'privacy' ? privacySections(info) : termsSections(info)
  return (
    <main className="pwa-safe-screen min-h-[100dvh] bg-[var(--oc-page)] px-4 py-6 sm:py-10">
      <article className="mx-auto max-w-[720px] rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <a href="/" className="oc-tap inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-accent)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> OpenCoach
          </a>
          <Logo className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-[28px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">{TITLES[kind]}</h1>
        {info.updated_on && (
          <p className="mt-1 text-[13px] text-[var(--oc-muted)]">Version {info.version}, du {formatDay(info.updated_on)}</p>
        )}
        <div className="mt-6">
          <LegalSections sections={sections} />
        </div>
        <p className="mt-8 border-t border-[var(--oc-border)] pt-4 text-[14px] text-[var(--oc-muted)]">
          À lire aussi : <a className="font-semibold text-[var(--oc-accent)]" href={LEGAL_PATHS[other]}>{TITLES[other]}</a>
        </p>
      </article>
    </main>
  )
}
