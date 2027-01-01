/**
 * Bilan de l'année : le relief des kilomètres, la comparaison à l'année
 * d'avant, les temps forts, les courses et le mot du coach.
 */

import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { shareFile } from '../../core/files/shareFile'
import { emailSeasonReview, fetchSeasonReview, type SeasonReview } from './seasonApi'
import { drawYearImage } from './shareImage'
import { YearAdvice, YearHours, YearRaces, YearRecords, YearRegularity } from './YearCards'
import { YearCompare } from './YearCompare'
import { YearHero } from './YearHero'
import { YearMonths } from './YearMonths'
import { monthFromUrl } from './monthReport'
import { ErrorText } from '../../components/ui/ErrorText'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonTiles } from '../../components/feedback/Skeletons'
import { isRemembered, useRemembered } from '../../core/cache/remembered'

const ROW = 'grid gap-3 lg:gap-5'

export function SeasonReviewPage() {
  const { toast } = useToast()
  const [year, setYear] = useState<number | undefined>(() => monthFromUrl(window.location.search)?.year ?? undefined)
  const [review, setReview] = useRemembered<SeasonReview | null>(`season:${year ?? ''}`, null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered(`season:${year ?? ''}`)
  const [sharing, setSharing] = useState(false)
  const [mailing, setMailing] = useState(false)

  useEffect(() => {
    let active = true
    setError(null)
    setLoading(true)
    fetchSeasonReview(year)
      .then(result => { if (active) setReview(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [year, setReview])

  async function share(current: SeasonReview) {
    setSharing(true)
    try {
      await shareFile(await drawYearImage(current), `opencoach-${current.year}.png`, `Mon année ${current.year}`)
    } catch (reason) {
      toast({ type: 'error', title: 'Partage impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setSharing(false)
    }
  }

  async function mail(current: SeasonReview) {
    setMailing(true)
    try {
      toast({ type: 'success', title: `Ton année ${current.year} est partie`, message: await emailSeasonReview(current.year) })
    } catch (reason) {
      toast({ type: 'error', title: 'E-mail non envoyé', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setMailing(false)
    }
  }

  const comparable = Boolean(review?.previous && review.previous_cumulative.length > 0)
  return (
    <main className="oc-page-shell">
      <h1 className="oc-page-title">Bilan de l’année</h1>
      {error && <ErrorText className="mt-3">{error}</ErrorText>}
      {loading && !review && (
        <SkeletonBlocks label="Chargement du bilan" className="mt-4 lg:mt-5">
          <SkeletonHero block="h-32" />
          <SkeletonTiles count={3} className="grid-cols-3" />
          <SkeletonCard lines={4} />
        </SkeletonBlocks>
      )}

      {review && (
        <div className={`mt-4 transition-opacity lg:mt-5 ${ROW} ${loading ? 'opacity-60' : ''}`}>
          <YearHero review={review} sharing={sharing} mailing={mailing} onYear={setYear} onShare={() => void share(review)} onMail={() => void mail(review)} />
          {review.totals.count > 0 && (
            <>
              <div className={`${ROW} ${comparable ? 'lg:grid-cols-[1.35fr_1fr]' : ''}`}>
                <YearCompare review={review} />
                <YearMonths review={review} />
              </div>
              <YearRecords records={review.records} />
              <div className={`${ROW} lg:grid-cols-[1.35fr_1fr]`}>
                <YearRegularity review={review} />
                <YearHours sports={review.sports} />
              </div>
            </>
          )}
          <div className={`${ROW} lg:grid-cols-2`}>
            <YearRaces races={review.races} />
            <YearAdvice review={review} />
          </div>
        </div>
      )}
    </main>
  )
}
