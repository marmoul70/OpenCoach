/** Rubriques du plan de course (stratégie, intensité, alimentation…), dans un panneau. */

import type { RacePlan } from '../racePlanApi'


export function RacePlanSections({ plan, titles }: {
  plan: RacePlan
  /** Débuts de titre des rubriques à montrer, dans cet ordre. */
  titles: string[]
}) {
  const sections = titles.flatMap(title => plan.sections.filter(section => section.title.startsWith(title)))
  return (
    <div className="space-y-3">
      {sections.map(section => (
        <section key={section.title} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">{section.title}</h3>
          <ul className="mt-2 space-y-2">
            {section.items.map(item => (
              <li key={item} className="flex gap-2.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                <span aria-hidden="true" className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
                <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
