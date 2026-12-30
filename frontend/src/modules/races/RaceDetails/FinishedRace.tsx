/**
 * Course courue (terminée ou abandonnée), sur le modèle d'une séance faite :
 * bilan, carte, courbes et montées d'un côté ; résultat, sortie associée,
 * ressenti, météo, ravitaillement et matériel de l'autre.
 */

import { useEffect, useState, type ReactNode } from 'react'

import { LoadingBar } from '../../../components/feedback/OpenCoachLoadingScreen'
import { fetchActivityDetailById, type ActivityDetailResponse } from '../../../core/activities'
import { ActivityEquipmentCard } from '../../activities/ActivityDetailPage/ActivityEquipmentCard'
import { ActivityWeatherCard } from '../../activities/ActivityDetailPage/ActivityWeatherCard'
import { AthleteFeelCard } from '../../activities/ActivityDetailPage/AthleteFeelCard'
import { ClimbsCard } from '../../activities/ActivityDetailPage/ClimbsCard'
import { MissingDetailNotice } from '../../activities/ActivityDetailPage/MissingDetailNotice'
import { CARD } from '../../activities/ActivityDetailPage/styles'
import type { DistanceRange } from '../../activities/ActivityCharts/lanes'
import { ActivityMap } from '../../activities/ActivityMap/ActivityMap'
import { ActivityStreamsSection } from '../../activities/ActivityStreams/ActivityStreamsSection'
import { FuelCard } from '../../nutrition/stock/FuelCard'
import type { Race } from '../types'
import { CompletedRace } from './CompletedRace'
import { PreviousEditionSection } from './PreviousEditionSection'
import { RaceActivityCard } from './RaceActivityCard'
import { RaceDebriefSection } from './RaceDebriefSection'
import { ErrorText } from '../../../components/ui/ErrorText'


export function FinishedRace({ race, course, onEdit }: { race: Race, course: ReactNode, onEdit: () => void }) {
  const [detail, setDetail] = useState<ActivityDetailResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [highlight, setHighlight] = useState<DistanceRange | null>(null)
  const { activityId } = race

  useEffect(() => {
    setError(null)
    setHoverIndex(null)
    setHighlight(null)
    if (!activityId) return setDetail(null)
    let active = true
    fetchActivityDetailById(activityId)
      .then(value => { if (active) setDetail(value) })
      .catch(reason => { if (active) { setDetail(null); setError(reason instanceof Error ? reason.message : 'Impossible de charger la sortie.') } })
    return () => { active = false }
  }, [activityId, version])

  const shown = detail?.id === activityId ? detail : null
  const view = shown?.detail
  const hoverPoint = hoverIndex != null ? view?.chart[hoverIndex] ?? null : null
  // Le bilan suit le résultat noté et le détail de la montre, arrivé après coup.
  const debriefKey = [race.status, activityId, race.actualTimeMinutes, race.actualDistanceKm, race.targetTimeMinutes, version].join('/')

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
      {/* Mobile : une colonne réordonnée ; PC : deux vraies colonnes. */}
      <div className="contents lg:block lg:min-w-0 lg:space-y-4">
        <div className="order-1 min-w-0"><RaceDebriefSection key={debriefKey} raceId={race.id} /></div>
        {activityId && !shown && !error && <div className="order-4 py-2"><LoadingBar /></div>}
        {error && <ErrorText className="order-4">{error}</ErrorText>}
        {shown && view?.available && (
          <>
            <div className="order-4 min-w-0 empty:hidden"><ActivityMap key={shown.id} chart={view.chart} zones={view.heart_rate_zones} hoverPoint={hoverPoint} highlight={highlight} /></div>
            <div className="order-5 min-w-0"><ActivityStreamsSection view={view} hoverIndex={hoverIndex} onHover={setHoverIndex} highlight={highlight} /></div>
            <div className="order-6 min-w-0 empty:hidden"><ClimbsCard climbs={shown.climbs ?? []} selected={highlight} onSelect={setHighlight} /></div>
          </>
        )}
        {shown && !view?.available && (
          <div className="order-4 min-w-0"><MissingDetailNotice auto activityId={shown.id} provider={shown.provider} onImported={() => setVersion(value => value + 1)} /></div>
        )}
        <div className="order-12 min-w-0">{course}</div>
      </div>

      <div className="contents lg:block lg:min-w-0 lg:space-y-4">
        <div className="order-2 min-w-0"><CompletedRace race={race} onEdit={onEdit} /></div>
        {shown && (
          <>
            <div className="order-3 min-w-0"><RaceActivityCard detail={shown} /></div>
            <div className="order-7 min-w-0 empty:hidden"><AthleteFeelCard feel={shown.athlete_feel} /></div>
            <div className="order-8 min-w-0 empty:hidden"><ActivityWeatherCard activityId={shown.id} /></div>
            <div className="order-9 min-w-0 empty:hidden"><FuelCard target={{ activityId: shown.id }} className={CARD} /></div>
            <div className="order-10 min-w-0 empty:hidden"><ActivityEquipmentCard key={shown.id} activityId={shown.id} equipment={shown.equipment} /></div>
          </>
        )}
        <div className="order-11 min-w-0 empty:hidden"><PreviousEditionSection raceId={race.id} /></div>
      </div>
    </div>
  )
}
