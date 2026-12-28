/** « Bilan de la semaine » : ce que la semaine a apporté, ton corps, et la suite. */

import { ArrowRight, ChevronRight, TrendingUp, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'

import type { ReviewPoint, WeeklyReview } from './weeklyReviewApi'
import { AskCoachIa } from '../../coachIa/AskCoachIa'
import { localDay } from '../../../core/checkin/offlineQueue'

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

function formatWeek(start: string, end: string): string {
  const from = new Date(`${start}T12:00:00`)
  const to = new Date(`${end}T12:00:00`)
  const sameMonth = from.getMonth() === to.getMonth()
  return sameMonth
    ? `du ${from.getDate()} au ${to.getDate()} ${MONTHS[to.getMonth()]}`
    : `du ${from.getDate()} ${MONTHS[from.getMonth()]} au ${to.getDate()} ${MONTHS[to.getMonth()]}`
}


/**
 * Titre court d'Aujourd'hui : « la semaine dernière » dès le lundi ; le dimanche soir,
 * la semaine dont on fait le bilan est encore la tienne.
 */
export function teaserTitle(review: WeeklyReview, today: string = localDay()): string {
  return today > review.weekEnd ? 'BILAN DE LA SEMAINE DERNIÈRE' : 'BILAN DE TA SEMAINE'
}


function ReviewHero({ review, title }: { review: WeeklyReview, title?: string }) {
  return (
    <>
      <p className="text-[13px] font-semibold tracking-wide text-[#a9b6d6]">
        {title ?? `BILAN DE LA SEMAINE · ${formatWeek(review.weekStart, review.weekEnd).toUpperCase()}`}
      </p>
      <p className="mt-2 break-words text-[18px] font-bold leading-snug">{review.headline}</p>
      <p className="mt-1 text-[14px] leading-5 text-[#d5dcef]">{review.summary}</p>
      {review.chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {review.chips.map(chip => (
            <span key={chip} className="rounded-full bg-[rgba(169,188,255,0.16)] px-2.5 py-0.5 text-[13px] font-semibold text-[#c9d4ff]">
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
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-[14px] bg-[#141a2b] p-4 text-left text-white">
      <ReviewHero review={review} title={teaserTitle(review)} />
      <span className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-[#a9bcff]">
        Lire le bilan <ChevronRight size={15} aria-hidden="true" />
      </span>
    </button>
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
      <div className="rounded-[14px] bg-[#141a2b] p-4 text-white sm:p-5">
        <ReviewHero review={review} />
      </div>

      <div className="grid gap-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5 lg:grid-cols-2">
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

      <div className="rounded-[14px] border border-[var(--oc-border)] border-l-4 bg-[var(--oc-surface)] border-l-[var(--oc-accent)] p-4 sm:p-5">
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
