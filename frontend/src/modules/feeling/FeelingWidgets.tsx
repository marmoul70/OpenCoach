import { useEffect, useState } from 'react'

import { Bed, CalendarCheck } from 'lucide-react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { useToast } from '../../components/ui/ToastProvider'
import {
  declineDailyAdaptation,
  fetchTodayCheckIn,
  saveDailyCheckIn,
  type DailyCheckInState,
  type SaveDailyCheckInPayload,
} from '../../core/checkin'

import { FeelingPanel } from './FeelingPanel'
import { CheckInHistoryCard, CheckInStatusCard } from './FeelingWidgets/CheckInSummary'
import { EnergyWidget } from './FeelingWidgets/EnergyWidget'
import { PainWidget } from './FeelingWidgets/PainWidget'
import { StateToggle } from './FeelingWidgets/StateToggle'
import { getErrorMessage } from './FeelingWidgets/utils'

/** Le ressenti justifie de changer la séance (mêmes seuils que le backend). */
function isUnwell(state: DailyCheckInState): boolean {
  const { checkin } = state
  return checkin.illness || checkin.unavailable || checkin.energy_rating <= 3 || checkin.pain_wellness_rating <= 3
}

export function FeelingWidgets() {
  const { toast } = useToast()
  const [state, setState] = useState<DailyCheckInState | null>(null)
  const [loading, setLoading] = useState(true)
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchTodayCheckIn()
      .then(result => { if (active) setState(result) })
      .catch(reason => toast({ type: 'error', title: 'Ressenti indisponible', message: getErrorMessage(reason) }))
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [toast])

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
    return result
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
    return <div className="flex min-h-64 items-center justify-center"><LoadingBar /></div>
  }

  const checkin = state?.checkin
  const illness = checkin?.illness ?? false
  const unavailable = checkin?.unavailable ?? false
  const sessions = state?.planned_sessions ?? []
  const openPanel = () => setPanelOpen(true)

  return (
    <div className="space-y-4">
      <CheckInStatusCard state={state} />

      {state && isUnwell(state) && sessions.length > 0 && (
        <section aria-label="Séance du jour" className="flex flex-wrap items-center gap-3 rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-[var(--oc-muted)]">Prévu aujourd’hui</p>
            <p className="text-[16px] font-bold text-[var(--oc-text)]">
              {sessions.map(session => `${session.title}, ${session.duration_minutes} min`).join(' · ')}
            </p>
          </div>
          <button type="button" onClick={openPanel} className="h-11 rounded-[12px] bg-[var(--oc-accent)] px-4 font-semibold text-white">
            Changer ma séance
          </button>
        </section>
      )}

      <section aria-label="Ton état aujourd’hui" className="grid items-start gap-3 md:grid-cols-2">
        <EnergyWidget
          value={checkin?.energy_rating ?? 5}
          onSave={async value => { await persist({ energy_rating: value }) }}
        />
        <PainWidget
          value={checkin?.pain_wellness_rating ?? 5}
          locations={checkin?.pain_locations ?? []}
          onSave={async value => {
            await persist({ pain_wellness_rating: value, ...(value === 5 ? { pain_locations: [] } : {}) })
            if (value <= 3) openPanel()
          }}
          onOpen={openPanel}
        />
        <StateToggle
          icon={Bed}
          title="Je suis malade"
          description={illness ? 'Repose-toi, le coach en tient compte.' : 'Aucun symptôme signalé aujourd’hui.'}
          on={illness}
          alert={illness}
          action={sessions.length > 0 ? 'Changer ma séance ou mettre le plan en pause' : 'Malade pour plusieurs jours ?'}
          onToggle={async () => {
            await persist({ illness: !illness })
            if (!illness) openPanel()
          }}
          onOpen={openPanel}
        />
        <StateToggle
          icon={CalendarCheck}
          title="Disponible aujourd’hui"
          description={unavailable ? checkin?.note || 'Tu ne peux pas t’entraîner aujourd’hui.' : 'Disponible pour l’entraînement prévu.'}
          on={!unavailable}
          alert={unavailable}
          action={sessions.length > 0 ? 'Changer ma séance' : 'Ajouter un motif'}
          onToggle={async () => {
            await persist({ unavailable: !unavailable, ...(unavailable ? { note: null } : {}) })
            if (!unavailable) openPanel()
          }}
          onOpen={openPanel}
        />
      </section>

      <CheckInHistoryCard reloadKey={state} />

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
