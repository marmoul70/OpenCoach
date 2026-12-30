/**
 * Documentation (`/help`) : une rubrique par page d'OpenCoach, sur le même
 * modèle que les Réglages. Le texte est dans `content/` ; à mettre à jour
 * quand une page change.
 */

import { ArrowUpRight, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { SectionHub } from '../../design-system/components/SectionHub'

import { OPEN_WELCOME_EVENT } from '../pwa/welcome'
import { HELP_TOPICS } from './content'
import type { HelpItem, HelpTopic } from './types'


/** Espaces insécables : pas de guillemet ni de « : » seul en bout de ligne. */
function typo(text: string): string {
  return text.replace(/« /g, '«\u00a0').replace(/ ([»:;?!%])/g, '\u00a0$1')
}


function openPath(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}


export function HelpPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const topics = HELP_TOPICS.filter(topic => isAdmin || !topic.adminOnly)

  return (
    <SectionHub
      eyebrow="Mode d’emploi"
      title="Documentation"
      description="Comment utiliser et régler chaque page d’OpenCoach."
      sections={topics}
      renderSection={id => {
        const topic = topics.find(item => item.id === id)
        return topic ? <TopicContent topic={topic} topics={topics} /> : null
      }}
    />
  )
}


function TopicContent({ topic, topics }: { topic: HelpTopic, topics: HelpTopic[] }) {
  const related = topics.filter(item => topic.related?.includes(item.id))

  return (
    <div className="space-y-7 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[15px] leading-relaxed text-[var(--oc-text)] lg:p-6 [&>*]:max-w-[760px]">
      <div>
        <p className="text-[16px]">{typo(topic.intro)}</p>
        {topic.path && (
          <button
            type="button"
            onClick={() => openPath(topic.path ?? '/')}
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[15px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-[var(--oc-accent-solid-hover)] active:scale-[0.96]"
          >
            Ouvrir la page
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {topic.id === 'app' && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_WELCOME_EVENT))}
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-semibold text-white transition hover:opacity-90"
          >
            Revoir l’écran de bienvenue
          </button>
        )}
      </div>

      {topic.see && <Part title={topic.id === 'glossary' ? 'Les définitions' : 'Ce que tu vois'}><Items items={topic.see} /></Part>}

      {topic.guides && (
        <Part title="Comment faire">
          <div className="space-y-5">
            {topic.guides.map(guide => (
              <div key={guide.title}>
                <h4 className="text-[15px] font-semibold">{typo(guide.title)}</h4>
                <ol className="mt-2 space-y-2">
                  {guide.steps.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]"
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 text-[var(--oc-text-secondary)]">{typo(step)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Part>
      )}

      {topic.settings && <Part title="Ce que tu peux régler"><Items items={topic.settings} /></Part>}

      {topic.tips && (
        <Part title="Bon à savoir">
          <ul className="list-disc space-y-2 pl-5 text-[var(--oc-text-secondary)] marker:text-[var(--oc-accent)]">
            {topic.tips.map(tip => <li key={tip}>{typo(tip)}</li>)}
          </ul>
        </Part>
      )}

      {related.length > 0 && (
        <Part title="À lire aussi">
          <div className="flex flex-wrap gap-2">
            {related.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => openPath(`/help?section=${item.id}`)}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-accent)]"
              >
                {item.label}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ))}
          </div>
        </Part>
      )}
    </div>
  )
}


function Part({ title, children }: { title: string, children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[18px] font-bold tracking-[-0.01em]">{title}</h3>
      {children}
    </section>
  )
}


function Items({ items }: { items: HelpItem[] }) {
  return (
    <dl className="divide-y divide-[var(--oc-border)] border-y border-[var(--oc-border)]">
      {items.map(([term, text]) => (
        <div key={term} className="py-2.5 sm:grid sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-4">
          <dt className="font-semibold">{typo(term)}</dt>
          <dd className="text-[var(--oc-text-secondary)]">{typo(text)}</dd>
        </div>
      ))}
    </dl>
  )
}
