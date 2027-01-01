/**
 * « Premier réglage » : parcours guidé d'un nouvel athlète, en cinq étapes (la dernière : course ou objectif), dans un
 * panneau latéral. Ce qu'il ne connaît pas (FC max, zones, VMA) est estimé par le
 * serveur et affiché comme tel ; tout reste modifiable dans le profil sportif.
 */

import { ArrowRight, Check, Watch, Flag, CalendarPlus, Gauge } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { loadAthleteProfile, updateAthleteProfile, type AthleteProfile } from '../../core/profile'
import { Choice } from '../profile/sport/ProfilePanels'
import { DAYS } from '../profile/sport/labels'
import { LevelFields } from '../profile/sport/LevelFields'
import { CANCEL, Field, INPUT, SAVE, UnitField } from '../races/formStyles'
import { createRace } from '../../core/races/api'
import { GoalOptions } from '../training/Goal/GoalOptions'
import { fetchGoal, saveGoal, type GoalOption } from '../training/Goal/goalApi'
import {
  applyDraft, blocker, chosenVma, draftFrom, draftLevel, draftTolerance, estimateQuery, number, RACE_DISTANCES, SETUP_STEPS, TARGET_DISTANCES, targetKm,
  type Estimates, type SetupDraft, type SetupStep,
} from './setup'

const TITLES: Record<SetupStep, string> = {
  you: 'Toi',
  heart: 'Ton cœur',
  pace: 'Ton allure',
  week: 'Ta semaine',
  goal: 'Ton objectif',
}

const INTROS: Record<SetupStep, string> = {
  you: 'Quelques repères pour que le coach t’adapte ses séances.',
  heart: 'Tes zones cardiaques règlent l’intensité des séances faciles. Pas de souci si tu ne connais pas tes chiffres : on les estime.',
  pace: 'Ta VMA règle les allures de travail. Si tu ne la connais pas, un temps de course récent suffit.',
  week: 'Une moyenne, pas un plafond : le coach fait progresser et te prévient d’une grosse semaine.',
  goal: 'Une course à préparer, ou un objectif : le coach construit tes semaines autour.',
}

const EMPTY: Estimates = { heart: null, vma: null }

function go(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function useEstimates(draft: SetupDraft | null, today: Date): Estimates {
  const [estimates, setEstimates] = useState<Estimates>(EMPTY)
  const query = draft ? estimateQuery(draft, today) : null
  useEffect(() => {
    if (query === null) return
    let alive = true
    const timer = window.setTimeout(() => {
      fetch(`/api/profile/estimates?${query}`, { credentials: 'same-origin' })
        .then(response => (response.ok ? response.json() as Promise<Estimates> : EMPTY))
        .then(value => { if (alive) setEstimates(value) })
        .catch(() => { if (alive) setEstimates(EMPTY) })
    }, 250)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [query])
  return estimates
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-[12px] bg-[var(--oc-accent-soft)] px-3 py-2.5 text-[14px] leading-[1.5] text-[var(--oc-text)]">{children}</p>
}

export function FirstSetup({ onClose }: { onClose: () => void }) {
  const today = useMemo(() => new Date(), [])
  const [draft, setDraft] = useState<SetupDraft | null>(null)
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [savedVma, setSavedVma] = useState(true)
  const [goalOptions, setGoalOptions] = useState<GoalOption[]>([])
  const [target, setTarget] = useState<'race' | 'goal' | null>(null)
  const { toast } = useToast()
  const estimates = useEstimates(draft, today)

  useEffect(() => {
    let alive = true
    loadAthleteProfile()
      .then((profile: AthleteProfile) => { if (alive) setDraft(draftFrom(profile)) })
      .catch(() => { if (alive) toast({ type: 'error', title: 'Profil illisible pour le moment.' }) })
    fetchGoal()
      .then(goal => {
        if (!alive) return
        setGoalOptions(goal.options)
        // Déjà une course principale ou un objectif : on le reprend.
        setDraft(current => (current && goal.goal ? { ...current, goal: goal.goal } : current))
      })
      .catch(() => {})
    return () => { alive = false }
  }, [toast])

  if (!draft) return <PagePanel eyebrow="Premier réglage" title="Un instant…" onClose={onClose}><div /></PagePanel>

  const step = SETUP_STEPS[index]
  const set = (patch: Partial<SetupDraft>) => setDraft(current => (current ? { ...current, ...patch } : current))
  const problem = blocker(step, draft, estimates, today)
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(item => item !== value) : [...list, value])

  const save = async () => {
    setSaving(true)
    try {
      await updateAthleteProfile(current => applyDraft(current, draft, estimates))
      setSavedVma(chosenVma(draft, estimates) != null)
      const km = targetKm(draft)
      if (draft.goalMode === 'race' && km != null) {
        const gain = number(draft.targetElevation)
        await createRace({
          date: draft.targetDate,
          name: draft.targetName.trim(),
          location: '',
          raceType: draft.targetTrail ? 'trail' : 'road',
          priority: 'primary',
          distanceKm: km,
          elevationGainM: gain,
          status: 'planned',
        })
        setTarget('race')
      } else if (draft.goalMode === 'goal' && draft.goal) {
        await saveGoal(draft.goal)
        setTarget('goal')
      }
      setDone(true)
    } catch (reason) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    const next: { icon: ReactNode, title: string, detail: string, path: string }[] = [
      { icon: <Watch className="h-5 w-5" aria-hidden="true" />, title: 'Relie ta montre', detail: 'COROS, ou une autre montre par Intervals.icu.', path: '/settings?section=coros' },
      ...(target ? [] : [{ icon: <Flag className="h-5 w-5" aria-hidden="true" />, title: 'Ajoute ta prochaine course', detail: 'Le programme se construit jusqu’à elle.', path: '/races' }]),
      { icon: <CalendarPlus className="h-5 w-5" aria-hidden="true" />, title: 'Crée ton programme', detail: 'Préparé tout de suite, dès cette semaine s’il y reste deux jours d’entraînement.', path: '/training' },
      // Démarrage : le coach propose le test lui-même après deux sorties de préparation.
      ...(savedVma ? [] : [{ icon: <Gauge className="h-5 w-5" aria-hidden="true" />, title: 'Ton premier test', detail: 'Après tes 2 premières sorties, le coach te propose un test de 6 minutes : il mesure ta VMA et ta FC max.', path: '/library?family=tests' }]),
    ]
    return (
      <PagePanel eyebrow="Premier réglage" title="C’est réglé" onClose={onClose}>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-white"><Check className="h-5 w-5" aria-hidden="true" /></span>
            <p className="text-[15px] leading-[1.5] text-[var(--oc-text)]">
              Ton profil est enregistré{target === 'race' ? ', ta course aussi' : target === 'goal' ? ', ton objectif aussi' : ''}. Ton premier test et ta montre préciseront ensuite tes seuils et ta VMA : le coach te proposera de les mettre à jour.
            </p>
          </div>
          <ol className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)]">
            {next.map(item => (
              <li key={item.title}>
                <button type="button" onClick={() => { onClose(); go(item.path) }} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="text-[var(--oc-accent)]">{item.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</span>
                    <span className="block text-[13px] leading-snug text-[var(--oc-muted)]">{item.detail}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </PagePanel>
    )
  }

  const heart = estimates.heart
  return (
    <PagePanel eyebrow={`Premier réglage · étape ${index + 1} sur ${SETUP_STEPS.length}`} title={TITLES[step]} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={event => {
          event.preventDefault()
          if (problem) return
          if (index < SETUP_STEPS.length - 1) setIndex(index + 1)
          else void save()
        }}
      >
        <div className="flex gap-1.5" aria-hidden="true">
          {SETUP_STEPS.map((item, position) => (
            <span key={item} className={`h-1.5 flex-1 rounded-full ${position <= index ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)]'}`} />
          ))}
        </div>
        <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">{INTROS[step]}</p>

        {step === 'you' && (
          <>
            <Field label="Date de naissance">
              <input type="date" className={INPUT} value={draft.birthDate} aria-label="Date de naissance" onChange={event => set({ birthDate: event.target.value })} />
            </Field>
            <Field label="Sexe">
              <div className="grid grid-cols-3 gap-2">
                <Choice pressed={draft.gender === 'female'} onClick={() => set({ gender: 'female' })}>Femme</Choice>
                <Choice pressed={draft.gender === 'male'} onClick={() => set({ gender: 'male' })}>Homme</Choice>
                <Choice pressed={draft.gender === 'other' || draft.gender === 'unspecified'} onClick={() => set({ gender: 'unspecified' })}>Ne pas dire</Choice>
              </div>
            </Field>
            <UnitField label="Poids" value={draft.weight} unit="kg" optional onChange={weight => set({ weight })} />
            <Field label="Ce que tu cours">
              <div className="grid grid-cols-2 gap-2">
                <Choice pressed={draft.disciplines.includes('road_running')} onClick={() => set({ disciplines: toggle(draft.disciplines, 'road_running') })}>Route</Choice>
                <Choice pressed={draft.disciplines.includes('trail_running')} onClick={() => set({ disciplines: toggle(draft.disciplines, 'trail_running') })}>Trail</Choice>
              </div>
            </Field>
          </>
        )}

        {step === 'heart' && (
          <>
            <Field label="Ta FC max">
              <div className="grid grid-cols-2 gap-2">
                <Choice pressed={draft.maxHrKnown} onClick={() => set({ maxHrKnown: true })}>Je la connais</Choice>
                <Choice pressed={!draft.maxHrKnown} onClick={() => set({ maxHrKnown: false })}>Estime-la</Choice>
              </div>
            </Field>
            {draft.maxHrKnown && <UnitField label="FC max" value={draft.maxHr} unit="bpm" onChange={maxHr => set({ maxHr })} />}
            <UnitField label="FC de repos" value={draft.restHr} unit="bpm" optional onChange={restHr => set({ restHr })} />
            {heart && (
              <Note>
                {heart.max_estimated ? <>FC max estimée selon ton âge : <strong>{heart.max_heart_rate} bpm</strong> (à 10 bpm près). </> : null}
                Seuil estimé à <strong>{heart.threshold_heart_rate_2} bpm</strong>, endurance facile jusqu’à <strong>{heart.zones.z2} bpm</strong>.
                Ton premier test et ta montre affineront ces valeurs.
              </Note>
            )}
          </>
        )}

        {step === 'pace' && (
          <>
            <Field label="Ta VMA">
              <div className="grid grid-cols-3 gap-2">
                <Choice pressed={draft.paceMode === 'vma'} onClick={() => set({ paceMode: 'vma' })}>Je la connais</Choice>
                <Choice pressed={draft.paceMode === 'race'} onClick={() => set({ paceMode: 'race' })}>Un temps</Choice>
                <Choice pressed={draft.paceMode === 'unknown'} onClick={() => set({ paceMode: 'unknown' })}>Je ne sais pas</Choice>
              </div>
            </Field>
            {draft.paceMode === 'vma' && <UnitField label="VMA" value={draft.vma} unit="km/h" onChange={vma => set({ vma })} />}
            {draft.paceMode === 'race' && (
              <>
                <Field label="Une course récente, à fond, sur route">
                  <select className={INPUT} value={draft.raceDistance} aria-label="Distance de la course" onChange={event => set({ raceDistance: event.target.value as SetupDraft['raceDistance'] })}>
                    {RACE_DISTANCES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <UnitField label="Heures" value={draft.raceHours} unit="h" onChange={raceHours => set({ raceHours })} />
                  <UnitField label="Minutes" value={draft.raceMinutes} unit="min" onChange={raceMinutes => set({ raceMinutes })} />
                  <UnitField label="Secondes" value={draft.raceSeconds} unit="s" onChange={raceSeconds => set({ raceSeconds })} />
                </div>
                {estimates.vma != null && <Note>VMA estimée : <strong>{String(estimates.vma).replace('.', ',')} km/h</strong>.</Note>}
              </>
            )}
            {draft.paceMode === 'unknown' && (
              <Note>Pas de souci. Après tes 2 premières sorties, le coach te proposera un test de 6 minutes pour la mesurer. En attendant, tes séances se règlent à la fréquence cardiaque.</Note>
            )}
          </>
        )}

        {step === 'week' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <UnitField label="Séances" value={draft.sessions} unit="/ sem." onChange={sessions => set({ sessions })} />
              <UnitField label="Temps" value={draft.hours} unit="h" optional onChange={hours => set({ hours })} />
            </div>
            <Field label="Jours où tu peux courir">
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS.map(day => (
                  <Choice key={day.value} pressed={draft.days.includes(day.value)} label={day.name} onClick={() => set({ days: toggle(draft.days, day.value) })}>{day.label}</Choice>
                ))}
              </div>
            </Field>
            <LevelFields
              level={draftLevel(draft)}
              tolerance={draftTolerance(draft)}
              onLevel={experience => set({ experience })}
              onTolerance={tolerance => set({ tolerance })}
            />
            <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
              {draft.experience ? 'Tu pourras changer ces deux réglages dans ton profil sportif.' : 'Niveau proposé d’après ton temps par semaine : change-le s’il ne te ressemble pas.'}
            </p>
          </>
        )}

        {step === 'goal' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Choice pressed={draft.goalMode === 'race'} onClick={() => set({ goalMode: 'race' })}>J’ai une course</Choice>
              <Choice pressed={draft.goalMode === 'goal'} onClick={() => set({ goalMode: 'goal' })}>Pas de course</Choice>
            </div>
            {draft.goalMode === 'race' ? (
              <>
                <Field label="Nom de la course">
                  <input className={INPUT} value={draft.targetName} maxLength={120} aria-label="Nom de la course" placeholder="10 km de ta ville" onChange={event => set({ targetName: event.target.value })} />
                </Field>
                <Field label="Date">
                  <input type="date" className={INPUT} value={draft.targetDate} aria-label="Date de la course" onChange={event => set({ targetDate: event.target.value })} />
                </Field>
                <Field label="Distance">
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {TARGET_DISTANCES.map(item => (
                      <Choice key={item.value} pressed={draft.targetDistance === item.value} onClick={() => set({ targetDistance: item.value })}>{item.label}</Choice>
                    ))}
                  </div>
                </Field>
                {draft.targetDistance === 'other' && <UnitField label="Distance" value={draft.targetKm} unit="km" onChange={targetKm => set({ targetKm })} />}
                <Field label="Terrain">
                  <div className="grid grid-cols-2 gap-2">
                    <Choice pressed={!draft.targetTrail} onClick={() => set({ targetTrail: false })}>Route</Choice>
                    <Choice pressed={draft.targetTrail} onClick={() => set({ targetTrail: true })}>Trail</Choice>
                  </div>
                </Field>
                {draft.targetTrail && <UnitField label="Dénivelé positif" value={draft.targetElevation} unit="m" optional onChange={targetElevation => set({ targetElevation })} />}
                <Note>Le parcours, l’heure de départ et ton objectif de temps s’ajoutent ensuite sur la page de la course.</Note>
              </>
            ) : (
              goalOptions.length
                ? <GoalOptions options={goalOptions} selected={draft.goal} onSelect={goal => set({ goal })} />
                : <Note>Les objectifs se chargent…</Note>
            )}
          </>
        )}

        {problem && <p className="text-[13px] text-[var(--oc-muted)]" role="status">{problem}</p>}
        <div className="flex items-center justify-between gap-2 pt-1">
          {index > 0
            ? <button type="button" className={CANCEL} onClick={() => setIndex(index - 1)}>Retour</button>
            : <button type="button" className={CANCEL} onClick={onClose}>Plus tard</button>}
          <button type="submit" className={SAVE} disabled={Boolean(problem) || saving}>
            {index < SETUP_STEPS.length - 1 ? 'Continuer' : saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </PagePanel>
  )
}
