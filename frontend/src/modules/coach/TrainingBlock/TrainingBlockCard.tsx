/** « Ta priorité » : ce qui te limite pour ta prochaine course, et le bilan du dernier bloc en panneau. */

import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { useState } from 'react'

import { SkeletonCard } from '../../../components/feedback/Skeletons'
import { Card, CardChevron, CardHeader } from '../../../components/ui/Card'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { localDay } from '../../../core/checkin/offlineQueue'
import { blockDates, focusStart, focusText, focusTitle, type BlockReview, type TrainingBlock } from './trainingBlock'

const TRENDS = {
  better: { icon: ArrowUp, word: 'En progrès', color: 'text-[var(--oc-accent)]' },
  stable: { icon: Minus, word: 'Stable', color: 'text-[var(--oc-muted)]' },
  worse: { icon: ArrowDown, word: 'En retrait', color: 'text-[var(--oc-warning)]' },
}

function ReviewPanel({ review, onClose }: { review: BlockReview, onClose: () => void }) {
  return (
    <PagePanel eyebrow={`${review.weeks} semaines · ${blockDates(review)}`} title="Bilan de ton dernier bloc" onClose={onClose}>
      <div className="space-y-3">
        <Card>
          <p className="text-[18px] font-bold leading-snug">{review.headline}</p>
          <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.summary}</p>
        </Card>
        {review.items.length > 0 && (
          <Card ariaLabel="Ce qui a bougé">
            <CardHeader title="Ce qui a bougé" />
            <ul className="mt-2 divide-y divide-[var(--oc-border)]">
              {review.items.map(item => {
                const trend = TRENDS[item.trend as keyof typeof TRENDS] ?? TRENDS.stable
                const Icon = trend.icon
                return (
                  <li key={item.key} className="py-3 first:pt-1 last:pb-0">
                    <p className="flex items-center justify-between gap-3">
                      <span className="min-w-0 text-[15px] font-semibold">{item.label}</span>
                      <span className={`inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold ${trend.color}`}>
                        <Icon className="h-4 w-4" aria-hidden="true" />{trend.word}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{item.text}</p>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
        <Card>
          <p className="text-[16px] font-bold">{review.next_title}</p>
          <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{review.next_text}</p>
        </Card>
      </div>
    </PagePanel>
  )
}

export function TrainingBlockCard({ block }: { block: TrainingBlock | null | undefined }) {
  const [open, setOpen] = useState(false)
  if (block === undefined) return <SkeletonCard lines={3} />
  if (block === null) return null
  const { focus, review } = block
  const start = focus && focusStart(focus, localDay())
  return (
    <Card ariaLabel="Ta priorité">
      {focus && (
        <>
          <CardHeader title={focus.label ? 'Ta priorité' : 'Ce qui te limite'} meta={<span className="block max-w-[11rem] truncate sm:max-w-[20rem]">{focus.race_name}</span>} />
          <p className="mt-1 text-[18px] font-bold leading-snug">{focusTitle(focus)}</p>
          <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{focusText(focus)}</p>
          {focus.effect && (
            <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
              <span className="font-semibold text-[var(--oc-text)]">Dans ton plan.</span> {focus.effect}{start && ` ${start}`}
            </p>
          )}
        </>
      )}
      {review && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex min-h-11 w-full items-center gap-3 text-left ${focus ? 'mt-3 border-t border-[var(--oc-border)] pt-3' : ''}`}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-[var(--oc-muted)]">Bilan de ton dernier bloc</span>
            <span className="mt-0.5 block text-[15px] font-semibold leading-snug">{review.headline}</span>
          </span>
          <CardChevron />
        </button>
      )}
      {open && review && <ReviewPanel review={review} onClose={() => setOpen(false)} />}
    </Card>
  )
}

/** Aujourd'hui, juste après la fin d'un bloc : une ligne qui ouvre le bilan. */
export function BlockReviewTeaser({ block }: { block: TrainingBlock | null | undefined }) {
  const [open, setOpen] = useState(false)
  const review = block?.review
  if (!review?.show_on_today) return null
  return (
    <>
      <Card onOpen={() => setOpen(true)} openLabel={`Bilan de ton dernier bloc : ${review.headline} Lire le bilan`}>
        <span className="flex min-h-6 items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-[var(--oc-muted)]">Bilan de ton dernier bloc</span>
          <CardChevron />
        </span>
        <span className="mt-1 block text-[18px] font-bold leading-snug">{review.headline}</span>
      </Card>
      {open && <ReviewPanel review={review} onClose={() => setOpen(false)} />}
    </>
  )
}
