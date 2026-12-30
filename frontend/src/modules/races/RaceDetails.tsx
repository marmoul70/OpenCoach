/**
 * Page d'une course. À venir : carte nuit, tuiles du jour J, temps estimé,
 * préparation et parcours. À partir du jour de la course, une carte demande le
 * résultat (terminée, DNF, DNS) ; courue : bilan et résultat.
 */

import { ArrowLeft, BellRing, ClipboardCheck, FileText, Flag, Pencil, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'

import { ActionMenu } from '../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { findBudgetItem, formatEuros, openBudgetPanel, refreshBudget, useBudget } from '../../core/budget/budgetStore'
import { openNewReminder } from '../reminders/remindersApi'
import { CompletedRace } from './RaceDetails/CompletedRace'
import { FinishedRace } from './RaceDetails/FinishedRace'
import { PreviousEditionSection } from './RaceDetails/PreviousEditionSection'
import { RaceCourseSection } from './RaceDetails/RaceCourseSection'
import { RaceOutcomeCard, RaceOutcomePanel } from './RaceDetails/RaceOutcomePanel'
import { RacePreparationSection } from './RaceDetails/RacePreparationSection'
import { FormProjectionCard } from '../health/FormProjection/FormProjectionCard'
import { RaceSheet } from './RaceDetails/RaceSheet'
import { RaceTiles } from './RaceDetails/RaceTiles'
import { RaceTimeCard } from './RaceDetails/RaceTimeCard'
import { useRaceDay } from './RaceDetails/useRaceDay'
import type { ResultStatus } from './RaceDetails/utils'
import { RaceForm } from './RaceForm'
import { RaceHero } from './RaceHero'
import { RaceEvePanel } from './RaceDetails/RaceEvePanel'
import { RaceSleepCard } from './RaceDetails/RaceSleepCard'
import { TimeTrialCard } from './RaceDetails/TimeTrialCard'
import { RaceAcclimatizationCard } from './RaceDetails/RaceAcclimatizationCard'
import { daysUntil } from './RacePage/utils'
import { useRaces } from './raceStore'
import type { Race } from './types'
import { AskCoachIa } from '../coachIa/AskCoachIa'
import { ErrorText } from '../../components/ui/ErrorText'


const COURSE_ANCHOR = 'parcours-course'

export function RaceDetails({ race, onClose }: { race: Race, onClose: () => void }) {
  const { removeRace } = useRaces()
  const { budget } = useBudget()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [outcome, setOutcome] = useState<{ status?: ResultStatus } | null>(null)
  const [passagesOpen, setPassagesOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const planned = race.status === 'planned'
  const days = daysUntil(race.date)
  const finished = race.status === 'completed' || race.status === 'abandoned'
  const ahead = planned && days >= 0
  const day = useRaceDay(race, ahead)
  const budgetItem = findBudgetItem(budget, 'race', race.id)
  const priced = budgetItem?.entries.some(entry => entry.amount_eur !== null)

  async function handleDelete() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await removeRace(race.id)
      onClose()
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Impossible de supprimer la course.')
      setDeleting(false)
    }
  }

  async function openPrice() {
    // Course ajoutée depuis la dernière lecture du budget : le relire d'abord.
    if (!budgetItem) await refreshBudget()
    openBudgetPanel({ mode: 'item', kind: 'race', refId: race.id })
  }

  // La notification de la veille ouvre la check-list (`?panel=eve`).
  const [eveOpen, setEveOpen] = useState(() => new URLSearchParams(window.location.search).get('panel') === 'eve')
  function closeEve() {
    setEveOpen(false)
    const url = new URL(window.location.href)
    if (url.searchParams.has('panel')) {
      url.searchParams.delete('panel')
      window.history.replaceState(window.history.state, '', url.toString())
    }
  }

  function openPassages() {
    if (day.course) setPassagesOpen(true)
    else document.getElementById(COURSE_ANCHOR)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const course = (
    <div id={COURSE_ANCHOR}>
      <RaceCourseSection
        race={race}
        {...(ahead ? { passagesOpen, onPassagesChange: setPassagesOpen } : {})}
      />
    </div>
  )
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="-ml-2 inline-flex h-11 items-center gap-2 rounded-full px-2 text-[15px] font-semibold text-[var(--oc-text)] transition hover:bg-[var(--oc-surface-muted)]">
          <ArrowLeft className="h-[19px] w-[19px]" aria-hidden="true" />
          Courses
        </button>
        <div className="flex items-center gap-2">
          {ahead && (
            <button type="button" onClick={() => setSheetOpen(true)} aria-label="Fiche de course" className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]">
              <FileText className="h-[17px] w-[17px] text-[var(--oc-accent)]" aria-hidden="true" />
              Fiche
            </button>
          )}
          <div className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] [&_button]:!h-[42px] [&_button]:!w-[42px] [&_button]:!rounded-full">
            <ActionMenu
              compact
              ariaLabel="Options de la course"
              groups={[
                {
                  items: [
                    ...(planned ? [{ key: 'edit', label: 'Modifier', description: 'Date, heure de départ, objectif, distance…', icon: <Pencil className="h-4 w-4" />, onSelect: () => setEditOpen(true) }] : []),
                    {
                      key: 'outcome',
                      label: 'Résultat',
                      description: planned && days > 0 ? 'Pas de départ (DNS) ; le reste, dès le jour de la course' : 'Associer ta sortie, abandon (DNF), pas de départ (DNS)',
                      icon: <Flag className="h-4 w-4" />,
                      onSelect: () => setOutcome({}),
                    },
                    { key: 'price', label: 'Tarif', description: priced && budgetItem ? `${formatEuros(budgetItem.total_eur)} : inscription, trajet, hébergement…` : 'Inscription, trajet, hébergement…', icon: <Wallet className="h-4 w-4" />, onSelect: () => void openPrice() },
                    ...(planned ? [{ key: 'reminder', label: 'Rappel', description: 'Ouverture des inscriptions, dossard à retirer… : une notification le jour venu', icon: <BellRing className="h-4 w-4" />, onSelect: () => openNewReminder({ title: `Inscriptions : ${race.name}`, raceId: race.id }) }] : []),
                  ],
                },
                { items: [{ key: 'delete', label: 'Supprimer la course', icon: <Trash2 className="h-4 w-4" />, onSelect: () => setDeleteOpen(true) }] },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:space-y-5">
        <RaceHero race={race} onAddStartTime={ahead ? () => setEditOpen(true) : undefined} />

        {planned && days >= 0 && days <= 2 && (
          <button
            type="button"
            onClick={() => setEveOpen(true)}
            aria-haspopup="dialog"
            className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-accent)]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block text-[16px] font-bold text-[var(--oc-text)]">{days === 0 ? 'Aujourd’hui, ta course' : days === 1 ? 'Demain, ta course' : 'Après-demain, ta course'}</span>
              <span className="block text-[14px] text-[var(--oc-text-secondary)]">La check-list de la veille : dossard, papiers, matériel, ravitos, repas.</span>
            </span>
          </button>
        )}
        {planned && race.priority === 'primary' && days >= 0 && days <= 5 && <RaceSleepCard raceId={race.id} />}
        {planned && days >= 0 && race.raceRole === 'time_trial' && <TimeTrialCard distanceKm={race.distanceKm} />}
        {planned && days >= 0 && <RaceAcclimatizationCard raceId={race.id} raceName={race.name} />}
        {ahead && <RaceTiles race={race} day={day} onOpenPassages={openPassages} />}
        {planned && days >= 0 && <RaceEvePanel race={race} day={day} open={eveOpen} onClose={closeEve} />}
        {ahead && <AskCoachIa question="Comment aborder cette course ? Donne-moi les points clés de ma stratégie, de mon ravitaillement et des derniers jours." />}
        {finished && <AskCoachIa question="Que retenir de cette course pour la suite de ma saison ?" />}
        {/* Le matin de la course, les conseils restent devant le résultat à noter. */}
        {planned && days <= 0 && <RaceOutcomeCard onChoose={status => setOutcome({ status })} />}

        {finished && <FinishedRace race={race} course={course} onEdit={() => setOutcome({})} />}

        {/* PC : parcours à gauche ; téléphone : le temps et la préparation passent d'abord. */}
        {!finished && <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
          <div className="min-w-0 space-y-4 lg:order-2">
            {ahead && day.plan && <RaceTimeCard plan={day.plan} primary={race.priority === 'primary'} targetMinutes={race.targetTimeMinutes} />}
            {ahead && <RacePreparationSection race={race} />}
            {ahead && <FormProjectionCard raceId={race.id} />}
            {!planned && <CompletedRace race={race} onEdit={() => setOutcome({})} />}
            {planned && <PreviousEditionSection raceId={race.id} />}
          </div>
          <div className="min-w-0 lg:order-1">{course}</div>
        </div>}
      </div>

      {sheetOpen && <RaceSheet race={race} onClose={() => setSheetOpen(false)} />}
      {outcome && <RaceOutcomePanel race={race} initialStatus={outcome.status} onClose={() => setOutcome(null)} />}
      {editOpen && <RaceForm open race={race} onClose={() => setEditOpen(false)} />}
      <ConfirmDialog
        open={deleteOpen}
        title="Supprimer cette course ?"
        confirmLabel={deleting ? 'Suppression…' : 'Supprimer'}
        tone="danger"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => { if (!deleting) { setDeleteOpen(false); setDeleteError(null) } }}
      >
        <p>« {race.name} » sera supprimée pour de bon. Ton programme est refait si elle comptait dans ta préparation.</p>
        {deleteError && <ErrorText>{deleteError}</ErrorText>}
      </ConfirmDialog>
    </>
  )
}
