/** « Comprendre la séance » : objectif, conseils pour toi, terrain, erreurs à éviter. */

import { PersonalAdviceSection } from '../PersonalAdviceSection'
import type { SessionGuidance } from '../sessionGuidanceApi'

import { Bullets } from './StepPanel'
import { AskCoachIa } from '../../coachIa/AskCoachIa'

const TITLE = 'mb-1 text-[16px] font-bold text-[var(--oc-text)]'
const TEXT = 'text-[15px] leading-[1.55] text-[var(--oc-text-secondary)]'

const MEASURES: Record<string, string> = {
  duration: 'durée', distance: 'distance', pace: 'allure', speed: 'vitesse',
  heart_rate: 'fréquence cardiaque', max_heart_rate: 'FC maximale', heart_rate_drift: 'dérive cardiaque',
  elevation_gain: 'D+', elevation_loss: 'D−', interval_consistency: 'régularité', recovery: 'récupération',
  cadence: 'cadence', nutrition: 'nutrition', training_load: 'charge', completion: 'réalisation',
  perceived_effort: 'ressenti', wellness: 'bien-être', fatigue: 'fatigue', sleep: 'sommeil',
}

export function SessionContext({ guidance }: { guidance: SessionGuidance }) {
  const strength = guidance.session_type.startsWith('strength')
  const lists = [
    { title: 'Avant', lines: guidance.preparation },
    // Renforcement : sans étapes à toucher, la mise en route et la fin se lisent ici.
    { title: 'Échauffement', lines: strength ? guidance.warmup.map(step => step.description) : [] },
    { title: 'Conseils', lines: guidance.execution_advice },
    { title: 'À éviter', lines: guidance.warnings },
    { title: 'Après', lines: strength ? guidance.cooldown.map(step => step.description) : [] },
  ].filter(list => list.lines.length > 0)

  return (
    <div className="space-y-5 p-1 pb-6">
      <section className="rounded-[14px] bg-[var(--oc-accent-soft)] px-4 py-3.5">
        <h3 className="text-[14px] font-semibold text-[var(--oc-accent)]">Objectif</h3>
        <p className="mt-0.5 text-[15px] font-semibold leading-[1.5] text-[var(--oc-text)]">{guidance.objective}</p>
      </section>
      <PersonalAdviceSection advice={guidance.personal_advice ?? []} />
      <section>
        <h3 className={TITLE}>Pourquoi ?</h3>
        <p className={TEXT}>{guidance.coach_rationale}</p>
      </section>
      <section>
        <h3 className={TITLE}>Terrain</h3>
        <p className={TEXT}>{guidance.terrain_recommendation}</p>
      </section>
      {lists.map(list => (
        <section key={list.title}>
          <h3 className={TITLE}>{list.title}</h3>
          <Bullets>{list.lines}</Bullets>
        </section>
      ))}
      {guidance.analysis_targets.length > 0 && (
        <section>
          <h3 className={TITLE}>Regardé après la séance</h3>
          <p className={`${TEXT} first-letter:uppercase`}>
            {guidance.analysis_targets.map(target => MEASURES[target] ?? target.replaceAll('_', ' ')).join(', ')}.
          </p>
        </section>
      )}
      <AskCoachIa question="Pourquoi cette séance maintenant, et comment bien la réussir ?" />
    </div>
  )
}
