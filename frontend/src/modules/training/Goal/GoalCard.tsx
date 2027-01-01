/**
 * « Ton objectif » dans le Plan, quand aucune course principale n'est prévue :
 * choisir un objectif (garder la forme, gagner en vitesse…), voir où on en est,
 * en changer (à partir de la semaine suivante). Une vraie course passe devant.
 */

import { Flag, Target, Timer } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '../../../components/ui/Button'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { GoalOptions } from './GoalOptions'
import {
  applyChronoVma, chronoTime, fetchGoal, GOAL_CHANGED_EVENT, goalWeekText, kmh, RACE_GOALS, saveGoal, shortDay,
  type TrainingGoal,
} from './goalApi'
import { INPUT } from '../../races/formStyles'
import { useRemembered } from '../../../core/cache/remembered'

function go(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function GoalCard({ onChanged }: { onChanged?: () => void }) {
  const [goal, setGoal] = useRemembered<TrainingGoal | null>('training-goal', null)
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [trialDate, setTrialDate] = useState('')
  const { toast } = useToast()

  const load = useCallback(() => {
    fetchGoal().then(setGoal).catch(() => setGoal(null))
  }, [setGoal])

  useEffect(() => {
    load()
    window.addEventListener(GOAL_CHANGED_EVENT, load)
    return () => window.removeEventListener(GOAL_CHANGED_EVENT, load)
  }, [load])

  // Une vraie course principale passe devant ; le chrono de l'objectif, non.
  if (!goal || (goal.primary_race && !goal.primary_race.time_trial)) return null

  const openChooser = (preset?: string | null) => {
    setChoice(preset ?? goal.upcoming ?? goal.goal)
    setTrialDate('')
    setOpen(true)
  }

  const save = async () => {
    if (!choice) return
    setSaving(true)
    try {
      const saved = await saveGoal(choice, RACE_GOALS.has(choice) ? trialDate || undefined : undefined)
      setGoal(saved)
      setOpen(false)
      const trial = saved.time_trial && RACE_GOALS.has(choice) ? ` Chrono le ${shortDay(saved.time_trial.date)}.` : ''
      toast({
        type: 'success',
        title: saved.upcoming ? `${saved.upcoming_label} à partir de lundi` : `Objectif : ${saved.label}`,
        message: (saved.upcoming ? 'Ta semaine en cours ne change pas.' : 'Le coach en tient compte pour tes prochaines semaines.') + trial,
      })
      if (saved.planning_warning) toast({ type: 'warning', title: saved.planning_warning })
      onChanged?.()
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Impossible d’enregistrer ton objectif.' })
    } finally {
      setSaving(false)
    }
  }

  const applyVma = async () => {
    setSaving(true)
    try {
      const saved = await applyChronoVma()
      setGoal(saved)
      toast({ type: 'success', title: 'VMA mise à jour', message: 'Tes prochaines séances suivront ta nouvelle VMA.' })
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Impossible de mettre à jour ta VMA.' })
    } finally {
      setSaving(false)
    }
  }

  const week = goalWeekText(goal)
  const trial = goal.time_trial
  const chrono = goal.chrono
  const chronoGain = chrono?.vma != null && !chrono.applied && chrono.vma !== chrono.current_vma
  const raceChoice = choice != null && RACE_GOALS.has(choice)
  return (
    <>
      <section aria-label="Ton objectif" className="mt-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
            <Target className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[var(--oc-text-secondary)]">Ton objectif</p>
            {goal.goal ? (
              <>
                <h2 className="text-[17px] font-bold text-[var(--oc-text)]">{goal.label}</h2>
                {week && <p className="text-[14px] text-[var(--oc-text-secondary)]">{goal.finished ? 'Bloc terminé' : week}</p>}
              </>
            ) : (
              <>
                <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Pas de course prévue ?</h2>
                <p className="text-[14px] leading-snug text-[var(--oc-text-secondary)]">Choisis un objectif : le coach construit tes semaines autour de lui.</p>
              </>
            )}
            {trial && trial.status === 'planned' && (
              <button type="button" onClick={() => go(`/races/${trial.id}`)} className="oc-tap mt-1 flex items-center gap-1.5 text-[14px] font-medium text-[var(--oc-accent)]">
                <Timer className="h-4 w-4" aria-hidden="true" />
                {trial.name} le {shortDay(trial.date)}
              </button>
            )}
            {goal.time_trial_missing && (
              <p className="mt-1 text-[14px] leading-snug text-[var(--oc-text)]">Ton chrono a été retiré : reprogramme-le pour que le coach prépare ta fin de bloc.</p>
            )}
            {chrono && (
              <p className="mt-1 text-[14px] leading-snug text-[var(--oc-text)]">
                Ton chrono : <strong>{chronoTime(chrono.time_minutes)}</strong> sur {chrono.distance_km.toLocaleString('fr-FR')} km
                {chrono.vma != null && <> : VMA estimée à <strong>{kmh(chrono.vma)}</strong>{chrono.current_vma != null && !chrono.applied ? ` (profil : ${kmh(chrono.current_vma)})` : ''}.</>}
              </p>
            )}
            {goal.upcoming_label && (
              <p className="mt-1 text-[14px] text-[var(--oc-text)]">À partir de lundi : <strong>{goal.upcoming_label}</strong>.</p>
            )}
            {goal.finished && goal.next_label && (
              <p className="mt-1 text-[14px] leading-snug text-[var(--oc-text)]">Bien joué ! Pour la suite, le coach te propose <strong>{goal.next_label}</strong>.</p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {chronoGain && <Button onClick={() => void applyVma()} disabled={saving}>Mettre à jour ma VMA</Button>}
          {goal.time_trial_missing && goal.goal && <Button onClick={() => openChooser(goal.goal)}>Reprogrammer mon chrono</Button>}
          {goal.finished && goal.next_goal
            ? <Button onClick={() => openChooser(goal.next_goal)}>Choisir la suite</Button>
            : <Button variant={goal.goal ? 'secondary' : 'primary'} onClick={() => openChooser()}>{goal.goal ? 'Changer d’objectif' : 'Choisir mon objectif'}</Button>}
          <Button variant="secondary" onClick={() => go('/races')}>
            <Flag className="h-4 w-4" aria-hidden="true" />
            J’ai une course
          </Button>
        </div>
      </section>

      {open && (
        <PagePanel eyebrow="Plan" title="Ton objectif" onClose={() => setOpen(false)}>
          <div className="space-y-4">
            <p className="text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
              {goal.goal
                ? 'Un nouvel objectif commence lundi prochain : ta semaine en cours ne bouge pas.'
                : 'Ton objectif vaut dès cette semaine. Une course ajoutée plus tard passera devant.'}
            </p>
            <GoalOptions options={goal.options} selected={choice} onSelect={setChoice} />
            {raceChoice && (
              <div className="space-y-2 rounded-[14px] border border-[var(--oc-border)] p-3.5">
                <p className="text-[14px] leading-snug text-[var(--oc-text)]">
                  Un chrono en solo à la fin : la distance à fond, sur un parcours plat et mesuré. Le coach le prépare comme une course, et ton temps estimera ta VMA.
                </p>
                <label className="block text-[14px] font-medium text-[var(--oc-text)]">
                  Date du chrono (facultatif)
                  <input type="date" className={`${INPUT} mt-1`} value={trialDate} onChange={event => setTrialDate(event.target.value)} aria-label="Date du chrono" />
                </label>
                <p className="text-[13px] text-[var(--oc-text-secondary)]">Sans date, il tombe le dimanche de la dernière semaine du bloc. Tu pourras la changer sur sa page.</p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>Annuler</Button>
              <Button onClick={() => void save()} disabled={!choice || saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
            </div>
          </div>
        </PagePanel>
      )}
    </>
  )
}
