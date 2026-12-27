/**
 * « Ton objectif » dans le Plan, quand aucune course principale n'est prévue :
 * choisir un objectif (garder la forme, gagner en vitesse…), voir où on en est,
 * en changer (à partir de la semaine suivante). Une vraie course passe devant.
 */

import { Flag, Target } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '../../../components/ui/Button'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { GoalOptions } from './GoalOptions'
import { fetchGoal, GOAL_CHANGED_EVENT, goalWeekText, saveGoal, type TrainingGoal } from './goalApi'

function go(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function GoalCard({ onChanged }: { onChanged?: () => void }) {
  const [goal, setGoal] = useState<TrainingGoal | null>(null)
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(() => {
    fetchGoal().then(setGoal).catch(() => setGoal(null))
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(GOAL_CHANGED_EVENT, load)
    return () => window.removeEventListener(GOAL_CHANGED_EVENT, load)
  }, [load])

  if (!goal || goal.primary_race) return null

  const openChooser = (preset?: string | null) => {
    setChoice(preset ?? goal.upcoming ?? goal.goal)
    setOpen(true)
  }

  const save = async () => {
    if (!choice) return
    setSaving(true)
    try {
      const saved = await saveGoal(choice)
      setGoal(saved)
      setOpen(false)
      toast({
        type: 'success',
        title: saved.upcoming ? `${saved.upcoming_label} à partir de lundi` : `Objectif : ${saved.label}`,
        message: saved.upcoming ? 'Ta semaine en cours ne change pas.' : 'Le coach en tient compte pour tes prochaines semaines.',
      })
      onChanged?.()
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Impossible d’enregistrer ton objectif.' })
    } finally {
      setSaving(false)
    }
  }

  const week = goalWeekText(goal)
  return (
    <>
      <section aria-label="Ton objectif" className="mt-4 rounded-2xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
            <Target className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[var(--oc-text-secondary)]">Ton objectif</p>
            {goal.goal ? (
              <>
                <h2 className="text-[18px] font-semibold text-[var(--oc-text)]">{goal.label}</h2>
                {week && <p className="text-[14px] text-[var(--oc-text-secondary)]">{goal.finished ? 'Bloc terminé' : week}</p>}
              </>
            ) : (
              <>
                <h2 className="text-[18px] font-semibold text-[var(--oc-text)]">Pas de course prévue ?</h2>
                <p className="text-[14px] leading-snug text-[var(--oc-text-secondary)]">Choisis un objectif : le coach construit tes semaines autour de lui.</p>
              </>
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
