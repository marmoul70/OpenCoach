/** « Bilan de la semaine » : ce que la semaine a apporté, ton corps, et la suite. */

import { ArrowRight, TrendingUp, Wrench } from 'lucide-react'

import { Card, CardChevron } from '../../../components/ui/Card'
import type { ReactNode } from 'react'

import type { ReviewPoint, WeeklyReview } from './weeklyReviewApi'
import { AskCoachIa } from '../../coachIa/AskCoachIa'
import { localDay } from '../../../core/checkin/offlineQueue'

/**
 * Titre du bilan, le même sur Aujourd'hui et sur la page du coach : « la semaine dernière »
 * dès le lundi ; le dimanche soir, la semaine dont on fait le bilan est encore la tienne.
 */
export function teaserTitle(review: WeeklyReview, today: string = localDay()): string {
  return today > review.weekEnd ? 'Bilan de la semaine dernière' : 'Bilan de ta semaine'
}


function ReviewHero({ review, title }: { review: WeeklyReview, title: string }) {
  return (
    <>
      <p className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">
        {title}
      </p>
      <p className="mt-2 break-words text-[18px] font-bold leading-snug">{review.headline}</p>
      <p className="mt-1 text-[14px] leading-5 text-[var(--oc-text-secondary)]">{review.summary}</p>
      {review.chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {review.chips.map(chip => (
            <span key={chip} className="rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
              {chip}
            </span>
          ))}
        </div>
      )}
    </>
  )
}


/** Version courte pour Aujourd'hui : touche = bilan complet sur la page du coach. */
export function WeeklyReviewTeaser({ review, onOpen }: { review: WeeklyReview, onOpen: () => void }) {
  const title = teaserTitle(review)
  return (
    <Card onOpen={onOpen} openLabel={`${title} : ${review.headline} Lire le bilan`}>
      <span className="flex min-h-6 items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-[var(--oc-muted)]">{title}</span>
        <CardChevron />
      </span>
      <span className="mt-1 block break-words text-[18px] font-bold leading-snug">{review.headline}</span>
      <span className="mt-1 block text-[14px] leading-5 text-[var(--oc-text-secondary)]">{review.summary}</span>
      {review.chips.length > 0 && (
        <span className="mt-3 flex flex-wrap gap-1.5">
          {review.chips.slice(0, 2).map(chip => (
            <span key={chip} className="rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
              {chip}
            </span>
          ))}
        </span>
      )}
    </Card>
  )
}


function Points({ title, icon, points }: { title: string, icon: ReactNode, points: ReviewPoint[] }) {
  if (points.length === 0) return null
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-2 text-[14px] font-bold text-[var(--oc-text)]">{icon}{title}</p>
      <ul className="mt-2 space-y-2">
        {points.map(point => (
          <li key={point.title} className="text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
            <span className="font-semibold text-[var(--oc-text)]">{point.title}</span> {point.text}
          </li>
        ))}
      </ul>
    </div>
  )
}


export function WeeklyReviewCard({ review }: { review: WeeklyReview }) {
  return (
    <section aria-label="Bilan de la semaine" className="space-y-3">
      <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[var(--oc-text)] lg:p-5">
        <ReviewHero review={review} title={teaserTitle(review)} />
      </div>

      <div className="grid gap-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 lg:grid-cols-2">
        <Points
          title="Ce qui progresse"
          icon={<TrendingUp size={16} className="text-[var(--oc-accent)]" aria-hidden="true" />}
          points={review.progress}
        />
        <Points
          title="À travailler"
          icon={<Wrench size={16} className="text-[var(--oc-warning)]" aria-hidden="true" />}
          points={review.work}
        />
        {review.trend && (
          <div className="lg:col-span-2">
            <p className="text-[14px] font-bold text-[var(--oc-text)]">Sur 4 semaines</p>
            <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.trend}</p>
          </div>
        )}
        {review.raceGap && (
          <div className="lg:col-span-2">
            <p className="text-[14px] font-bold text-[var(--oc-text)]">Face à ta course</p>
            <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.raceGap}</p>
          </div>
        )}
        {review.body && (
          <div className="lg:col-span-2">
            <p className="text-[14px] font-bold text-[var(--oc-text)]">Ton corps</p>
            <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.body}</p>
          </div>
        )}
      </div>

      <div className="rounded-[14px] border border-[var(--oc-border)] border-l-4 bg-[var(--oc-surface)] border-l-[var(--oc-accent)] p-4 lg:p-5">
        <p className="text-[13px] font-semibold text-[var(--oc-muted)]">{review.nextLabel}</p>
        <p className="mt-0.5 text-[16px] font-bold text-[var(--oc-text)]">{review.nextTitle}</p>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.nextText}</p>
        {review.nextShapeNote && (
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
            <span className="font-semibold text-[var(--oc-text)]">Comment j’ai construit ta semaine.</span> {review.nextShapeNote}
          </p>
        )}
        {review.nextSessions.length > 0 && (
          <ul className="mt-3 space-y-2">
            {review.nextSessions.map(item => (
              <li key={item.day} className="flex items-start gap-2.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                <span className="w-10 shrink-0 font-semibold text-[var(--oc-text)]">{item.weekday}</span>
                <ArrowRight size={14} className="mt-[4px] shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                <span className="min-w-0">{item.text}</span>
              </li>
            ))}
          </ul>
        )}
        <AskCoachIa className="mt-4" question="Explique-moi le bilan de ma dernière semaine et ce qui m’attend cette semaine." />
      </div>
    </section>
  )
}
