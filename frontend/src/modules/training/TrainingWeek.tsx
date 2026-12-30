/**
 * Onglet Plan : la semaine affichée.
 *
 * Téléphone : la semaine en une carte, la séance du jour, ce qui vient puis
 * ce qui est passé ; une seconde vue montre les semaines jusqu'à la course.
 * PC : séance du jour et chemin jusqu'à la course en haut, sept colonnes dessous.
 */

import { useEffect, useState } from 'react'

import { useMinWidth } from '../../core/layout/useIsDesktop'

import { AddTrainingSessionModal } from './AddTrainingSessionModal'
import { CreateProgrammeCard } from './CreateProgrammeCard'
import { GoalCard } from './Goal/GoalCard'
import { WeekShapeNote } from './plan/WeekShapeNote'
import { TestSuggestionCard } from './TestSuggestion/TestSuggestionCard'
import { OptionalStrengthCard } from '../strength/OptionalStrengthCard'
import { DayPanel } from './plan/DayPanel'
import { PlanDayColumns, PlanDayRows } from './plan/PlanDays'
import { PlanHeader } from './plan/PlanHeader'
import { daySessions, splitDays } from './plan/weekDays'
import { weekText } from './plan/raceRoadWeeks'
import { RaceRoadCard, RaceRoadList } from './plan/RaceRoad'
import { SeasonPlan } from './plan/SeasonPlan'
import { PagePanel } from '../../components/ui/DetailPanel'
import { TodayCard } from './plan/TodayCard'
import { usePlanWeek } from './plan/usePlanWeek'
import { WeekProgressBar, WeekStrip, WeekTotalsLine } from './plan/WeekStrip'
import { openSessionPage } from './sessionRoute'
import { formatShortWeekRange, formatTrainingPhase, formatWeekType } from './trainingWeekPresentation'
import { WeeklyVolumeBanner } from './WeeklyVolumeBanner'
import { AbsencesCard } from './Absences/AbsencesCard'
import { WeekOutlookCard } from './WeekOutlookCard'


/** Sept colonnes lisibles à côté du menu latéral. */
const COLUMNS_FROM = 1200

const HEADING = 'text-[16px] font-bold tracking-[-0.01em] text-[var(--oc-text)]'


export function TrainingWeek() {
  const plan = usePlanWeek()
  const wide = useMinWidth(COLUMNS_FROM)
  const [view, setView] = useState<PlanView>('week')
  const [seasonOpen, setSeasonOpen] = useState(false)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [addDate, setAddDate] = useState<string | null>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [])

  const { weekStart, isCurrentWeek, isFutureWeek, isPastWeek, road, totals } = plan
  const split = splitDays(plan.days, plan.mobility)
  const showRoad = !wide && view === 'road' && road !== null
  const showSeason = !wide && view === 'season' && plan.trajectory !== null
  const notCreated = isFutureWeek && !plan.loading && plan.days.every(day => daySessions(day).length === 0)
  const expected = road?.weeks.find(week => week.weekStart === weekStart)
  const panelDay = plan.days.find(day => day.date === openDay)

  const title = isCurrentWeek ? 'Ta semaine' : isFutureWeek ? 'Semaine à venir' : 'Semaine passée'
  const phaseWeek = plan.weeklyPlan?.phaseWeekIndex
  const weekType = plan.weeklyPlan?.weekType
  const subtitle = [
    formatShortWeekRange(weekStart, plan.weekEnd),
    plan.trajectoryWeek
      ? `${formatTrainingPhase(plan.trajectoryWeek.phase)}${phaseWeek ? `, ${wide ? 'semaine' : 'sem.'} ${phaseWeek}` : ''}`
      : null,
    // « Travail » est la règle : seules les autres semaines sont annoncées.
    weekType && weekType !== 'loading' ? formatWeekType(weekType) : null,
  ].filter(Boolean).join(' · ')

  function addSession(date: string) {
    setOpenDay(null)
    setAddDate(date)
  }

  function selectWeek(date: string) {
    plan.goToDate(date)
    setSeasonOpen(false)
    if (wide) return
    setView('week')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  const shared = {
    today: plan.today,
    mobility: plan.mobility,
    proposals: plan.proposals,
    onOpenSession: openSessionPage,
    onAddSession: addSession,
  }

  const volume = (heading: React.ReactNode) => (
    <WeeklyVolumeBanner key={`${weekStart}-${plan.planVersion}`} weekStart={weekStart} editable={!isPastWeek} onWeekChanged={plan.changed}>
      {heading}
    </WeeklyVolumeBanner>
  )

  const header = (
    <PlanHeader
      title={title}
      subtitle={subtitle}
      isCurrentWeek={isCurrentWeek}
      onPreviousWeek={plan.goToPreviousWeek}
      onNextWeek={plan.goToNextWeek}
      onCurrentWeek={plan.goToCurrentWeek}
      note={!isPastWeek && <WeekShapeNote key={weekStart} note={totals.shapeNote} />}
    />
  )
  const todayCard = split.today && (
    <TodayCard day={split.today} upcoming={split.upcoming} emptyWeek={!plan.loading && plan.days.every(day => daySessions(day).length === 0)} {...shared} onChanged={plan.changed} />
  )
  const programme = !isPastWeek && (
    <>
      <CreateProgrammeCard onCreated={plan.programmeCreated} />
      {plan.isCurrentWeek && <GoalCard />}
      {plan.isCurrentWeek && <TestSuggestionCard />}
      {plan.isCurrentWeek && <OptionalStrengthCard />}
    </>
  )
  const pendingWeek = notCreated && (
    <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-4 py-3.5 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
      {expected && <strong className="mb-0.5 block text-[15px] font-bold text-[var(--oc-text)]">Prévu : {weekText(expected)}</strong>}
      Le détail n’est pas encore créé : le coach prépare la semaine suivante chaque dimanche soir.
    </p>
  )
  const outlook = <WeekOutlookCard weekStart={weekStart} />
  const absences = !isPastWeek && <AbsencesCard onChanged={plan.changed} />

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8">
      {wide ? (
        <>
          {header}
          {programme}
          <div className={`mt-5 grid items-start gap-4 ${todayCard && road ? 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]' : todayCard || road ? 'grid-cols-2' : ''}`}>
            {todayCard}
            <div className="space-y-3 empty:hidden">
              {road && <RaceRoadCard road={road} selected={weekStart} onSelectWeek={selectWeek} />}
              {plan.trajectory && (
                <button type="button" onClick={() => setSeasonOpen(true)} className="oc-tap px-1 text-[14px] font-semibold text-[var(--oc-accent)]">
                  Voir toute la saison
                </button>
              )}
              {(todayCard || !road) && outlook}
            </div>
            {!todayCard && road && <div className="space-y-3">{outlook}{pendingWeek}</div>}
          </div>
          <section aria-label="Ton programme" className="mt-6">
            {volume(
              <div className="flex items-center gap-5">
                <h2 className="text-[17px] font-bold tracking-[-0.025em] text-[var(--oc-text)]">Ton programme</h2>
                <div className="w-[150px] shrink-0"><WeekProgressBar totals={totals} /></div>
                <WeekTotalsLine totals={totals} status={plan.status} />
              </div>,
            )}
            {!road && pendingWeek}
            <PlanDayColumns days={plan.days} {...shared} emptyLabel={notCreated ? 'À venir' : 'Repos'} />
          </section>
          {absences && <div className="mt-6">{absences}</div>}
        </>
      ) : (
        <div className="mx-auto max-w-[680px] space-y-3">
          {showRoad || showSeason
            ? <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--oc-text)]">{showSeason ? 'Ta saison' : 'Ta préparation'}</h1>
            : header}
          {(road || plan.trajectory) && <ViewSwitch view={view} onChange={setView} road={road !== null} season={plan.trajectory !== null} />}
          {showSeason ? <SeasonPlan trajectory={plan.trajectory} onSelectWeek={selectWeek} /> : showRoad ? <RaceRoadList road={road} selected={weekStart} onSelectWeek={selectWeek} /> : (
            <>
              {programme}
              <WeekStrip days={plan.loads} totals={totals} status={plan.status} onOpenDay={setOpenDay} />
              {todayCard}
              {pendingWeek}
              {split.upcoming.length > 0 && !notCreated && (
                <section aria-label={isCurrentWeek ? 'À venir' : 'Séances'} className="pt-2">
                  {volume(<h2 className={HEADING}>{isCurrentWeek ? 'À venir' : 'Séances'}</h2>)}
                  <PlanDayRows days={split.upcoming} {...shared} />
                </section>
              )}
              {outlook}
              {absences}
              {split.earlier.length > 0 && (
                <section aria-label="Plus tôt cette semaine" className="pt-2">
                  {split.upcoming.length === 0
                    ? volume(<h2 className={HEADING}>Plus tôt cette semaine</h2>)
                    : <h2 className={`${HEADING} mb-2`}>Plus tôt cette semaine</h2>}
                  <PlanDayRows days={split.earlier} {...shared} />
                </section>
              )}
            </>
          )}
        </div>
      )}

      {panelDay && (
        <DayPanel
          day={panelDay}
          isPast={panelDay.date < plan.today}
          mobility={plan.mobility}
          proposals={plan.proposals}
          onOpenSession={openSessionPage}
          onAddSession={addSession}
          onClose={() => setOpenDay(null)}
        />
      )}
      {seasonOpen && (
        <PagePanel eyebrow="Plan" title="Ta saison" onClose={() => setSeasonOpen(false)}>
          <SeasonPlan trajectory={plan.trajectory} onSelectWeek={selectWeek} />
        </PagePanel>
      )}
      {addDate && (
        <AddTrainingSessionModal
          open
          date={addDate}
          onClose={() => setAddDate(null)}
        />
      )}
    </main>
  )
}


type PlanView = 'week' | 'road' | 'season'

function ViewSwitch({ view, onChange, road, season }: { view: PlanView, onChange: (view: PlanView) => void, road: boolean, season: boolean }) {
  const options = ([['week', 'Semaine'], ['road', 'Jusqu’à la course'], ['season', 'Saison']] as const)
    .filter(([key]) => key === 'week' || (key === 'road' ? road : season))
  return (
    <div role="group" aria-label="Affichage du plan" className={`grid gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)] ${options.length === 3 ? 'grid-cols-[1fr_1.5fr_1fr]' : 'grid-cols-2'}`}>
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          onClick={() => onChange(key)}
          className={`min-h-10 rounded-[9px] px-2 text-[14px] transition-colors duration-150 ${view === key ? 'bg-[var(--oc-surface)] font-semibold text-[var(--oc-text)] shadow-[0_1px_3px_rgba(14,17,19,0.14)]' : 'font-medium text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
