/**
 * Page Ressenti (version « Le visage du jour ») : carte nuit avec le visage et
 * les deux notes, séance du jour, ce qui est à signaler, la semaine en visages.
 * Tout changement de séance passe par le même panneau (`FeelingPanel`).
 */

import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import {
  CHECKIN_SYNCED_EVENT,
  declineDailyAdaptation,
  fetchCheckInHistory,
  fetchTodayCheckIn,
  fetchTodaySessions,
  pendingCheckIn,
  saveDailyCheckIn,
  weekComparison,
  type CheckInHistoryDay,
  type DailyCheckInState,
  type SaveDailyCheckInPayload,
  type TodaySession,
} from '../../core/checkin'
import { localDay } from '../../core/checkin/offlineQueue'

import { FeelingHero } from './FeelingDay/FeelingHero'
import { SessionToday } from './FeelingDay/SessionToday'
import { sessionsToDo } from './FeelingDay/sessionsToDo'
import { SignalCard } from './FeelingDay/SignalCard'
import { WeekFaces } from './FeelingDay/WeekFaces'
import { FeelingPanel } from './FeelingPanel'
import { getErrorMessage } from './FeelingWidgets/utils'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonList } from '../../components/feedback/Skeletons'
import { isRemembered, useRemembered } from '../../core/cache/remembered'

/** Ressenti noté sans réseau, plus récent que ce que le serveur connaît. */
function withPending(state: DailyCheckInState | null): DailyCheckInState | null {
  const pending = pendingCheckIn()
  if (!pending) return state
  return {
    checkin: { id: state?.checkin.id ?? 'pending', date: state?.checkin.date ?? localDay(), ...pending },
    planned_sessions: state?.planned_sessions ?? [],
    adaptation: null,
    pending: true,
  }
}

export function FeelingWidgets() {
  const { toast } = useToast()
  const [state, setState] = useRemembered<DailyCheckInState | null>('checkin-today', null)
  const [days, setDays] = useRemembered<CheckInHistoryDay[] | null>('checkin-history', null)
  const [today, setToday] = useRemembered<TodaySession[]>('checkin-sessions', [])
  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered('checkin-today')
  const [saving, setSaving] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    let active = true
    function load() {
      fetchTodayCheckIn()
        .then(result => { if (active) setState(withPending(result)) })
        .catch(reason => {
          const pending = withPending(null)
          if (pending) { if (active) setState(pending); return }
          toast({ type: 'error', title: 'Ressenti indisponible', message: getErrorMessage(reason) })
        })
        .finally(() => { if (active) setLoading(false) })
    }
    load()
    // Note gardée sans réseau, arrivée chez le coach : on relit le jour.
    function synced() {
      toast({ type: 'success', title: 'Ressenti envoyé', message: 'Le réseau est revenu : le coach en tient compte.' })
      load()
    }
    window.addEventListener(CHECKIN_SYNCED_EVENT, synced)
    return () => { active = false; window.removeEventListener(CHECKIN_SYNCED_EVENT, synced) }
  }, [toast, setState])

  // Relu après chaque réponse : le jour, la comparaison et les séances suivent.
  useEffect(() => {
    let active = true
    fetchTodaySessions()
      .then(value => { if (active) setToday(value) })
      .catch(() => { if (active) setToday([]) })
    fetchCheckInHistory(7)
      .then(value => { if (active) setDays(value) })
      .catch(() => { if (active) setDays(null) })
    return () => { active = false }
  }, [state, setDays, setToday])

  async function persist(changes: Partial<SaveDailyCheckInPayload>): Promise<DailyCheckInState> {
    const current = state?.checkin
    const result = await saveDailyCheckIn({
      energy_rating: current?.energy_rating ?? 5,
      pain_wellness_rating: current?.pain_wellness_rating ?? 5,
      illness: current?.illness ?? false,
      unavailable: current?.unavailable ?? false,
      pain_locations: current?.pain_locations ?? [],
      note: current?.note ?? null,
      ...changes,
    })
    setState(result)
    if (result.pending) {
      toast({ type: 'info', title: 'Gardé sur ton téléphone', message: 'Pas de réseau : ton ressenti partira dès qu’il reviendra.' })
    }
    return result
  }

  async function rate(changes: Partial<SaveDailyCheckInPayload>, after?: () => void) {
    setSaving(true)
    try {
      await persist(changes)
      after?.()
    } catch (reason) {
      toast({ type: 'error', title: 'Note non enregistrée', message: getErrorMessage(reason) })
    } finally {
      setSaving(false)
    }
  }

  async function keepSession() {
    try {
      if (state?.adaptation?.awaiting_athlete_decision) {
        await declineDailyAdaptation(state.checkin.id)
        setState(await fetchTodayCheckIn())
      }
      setPanelOpen(false)
    } catch (reason) {
      toast({ type: 'error', title: 'Choix non enregistré', message: getErrorMessage(reason) })
    }
  }

  async function afterChange() {
    setPanelOpen(false)
    setState(await fetchTodayCheckIn())
  }

  if (loading) {
    return (
      <SkeletonBlocks label="Chargement du ressenti">
        <SkeletonHero block="h-24" />
        <SkeletonCard lines={2} />
        <SkeletonList rows={3} />
      </SkeletonBlocks>
    )
  }

  const checkin = state?.checkin ?? null
  const hasSession = sessionsToDo(state, today).length > 0
  const openPanel = () => setPanelOpen(true)

  const hero = (
    <FeelingHero
      checkin={checkin}
      comparison={days ? weekComparison(days) : null}
      saving={saving}
      onEnergy={value => void rate({ energy_rating: value })}
      onWellness={value => void rate(
        { pain_wellness_rating: value, ...(value === 5 ? { pain_locations: [] } : {}) },
        value <= 3 ? openPanel : undefined,
      )}
      onPain={openPanel}
    />
  )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
      {/* Téléphone : visage, séance, signalements, semaine. PC : deux colonnes. */}
      <div className="contents lg:flex lg:flex-col lg:gap-5">
        <div className="order-1">{hero}</div>
        <div className="order-4"><WeekFaces days={days} /></div>
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-5">
        <div className="order-2"><SessionToday state={state} today={today} onKeep={() => void keepSession()} onChange={openPanel} /></div>
        <div className="order-3">
          <SignalCard
            checkin={checkin}
            hasSession={hasSession}
            onPain={openPanel}
            onIllness={async on => { await persist({ illness: on }); if (on) openPanel() }}
            onUnavailable={async on => { await persist({ unavailable: on, ...(on ? {} : { note: null }) }); if (on) openPanel() }}
          />
        </div>
      </div>

      <FeelingPanel
        open={panelOpen}
        state={state}
        onClose={() => setPanelOpen(false)}
        onPainLocation={async location => { await persist({ pain_locations: [location] }) }}
        onNote={async note => { await persist({ note: note.trim() || null }) }}
        onChanged={afterChange}
        onKeep={keepSession}
      />
    </div>
  )
}
