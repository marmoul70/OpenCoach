/**
 * Page « Analyse du coach » (`/coach`) : la décision du jour sur une carte nuit
 * (séance, forme du jour), les mesures qui l'expliquent, la semaine en cours,
 * puis le bilan de la semaine passée.
 */

import { Brain } from 'lucide-react'

import { useTrainingSessions } from '../training/trainingStore'
import { CoachHero } from './CoachPage/CoachHero'
import { LastWeekCard } from './CoachPage/LastWeekCard'
import { useWeeklyReview } from './WeeklyReview/useWeeklyReview'
import { WeeklyReviewCard } from './WeeklyReview/WeeklyReviewCard'
import { PageContainer } from './CoachPage/parts'
import { SignalsCard } from './CoachPage/SignalsCard'
import { WeekCard } from './CoachPage/WeekCard'
import { TrainingBlockCard } from './TrainingBlock/TrainingBlockCard'
import { useTrainingBlock } from './TrainingBlock/trainingBlock'
import { useCoachToday } from './useCoachToday'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonTiles } from '../../components/feedback/Skeletons'

function formatToday(): string {
  const label = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function CoachPage() {
  const { sessions } = useTrainingSessions()
  const { coach, loading, unavailable, error } = useCoachToday()
  const review = useWeeklyReview()
  const block = useTrainingBlock()

  const header = (
    <header className="mb-4 lg:mb-5">
      <p className="oc-page-eyebrow first-letter:uppercase">{formatToday()}</p>
      <h1 className="oc-page-title">Analyse du coach</h1>
    </header>
  )

  if (loading) {
    return (
      <PageContainer>
        {header}
        <SkeletonBlocks label="Analyse de ta situation…">
          <SkeletonHero block="h-28" />
          <SkeletonTiles count={4} />
          <SkeletonCard lines={4} />
        </SkeletonBlocks>
      </PageContainer>
    )
  }

  if (error || unavailable || !coach) {
    return (
      <PageContainer>
        {header}
        <div className="flex min-h-[320px] items-center justify-center">
          <div className="max-w-md text-center">
            <Brain className="mx-auto h-6 w-6 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            <h2 className="mt-3 text-[17px] font-bold text-[var(--oc-text)]">Analyse indisponible</h2>
            <p className="mt-1 text-[14px] text-[var(--oc-muted)]">{error ?? 'OpenCoach prépare encore ton analyse.'}</p>
          </div>
        </div>
      </PageContainer>
    )
  }

  const mainId = coach.sessionDecisions.find(item => item.session?.date === coach.date)?.session?.id
  // Autres séances du jour (renforcement, double séance…), sous la principale.
  const others = sessions.filter(item => item.date === coach.date && item.id !== mainId && item.type !== 'rest')

  return (
    <PageContainer>
      {header}
      <div className="space-y-3 lg:space-y-5">
        <CoachHero coach={coach} others={others} />
        {/* En début de semaine, le bilan passe juste sous la décision du jour. */}
        {review?.showOnToday && <WeeklyReviewCard review={review} />}
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-5">
          <SignalsCard coach={coach} />
          <WeekCard coach={coach} sessions={sessions} />
        </div>
        <TrainingBlockCard block={block} />
        {review && !review.showOnToday && <WeeklyReviewCard review={review} />}
        {!review && coach.weeklyDebrief && <LastWeekCard debrief={coach.weeklyDebrief} />}
      </div>
    </PageContainer>
  )
}
