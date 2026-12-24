/** Étapes d'une séance : une ligne chacune, un seul repère ; le reste s'ouvre au toucher. */

import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { NON_CARDIO_COLOR, zoneColor, type Zone } from '../../today/zones'
import { formatMinutes } from '../plan/weekLoad'
import type { SessionGuidance, SessionGuidanceStep } from '../sessionGuidanceApi'

import { StepPanel } from './StepPanel'
import { isHilly, mainReading, repetitionTime, secondReading, stepZone, type Reading } from './targets'

interface Item {
  step: SessionGuidanceStep
  name: string
  main: boolean
  zone: Zone
}

/** Étapes dans l'ordre ; `main` : le travail, mis en valeur. */
function stepItems(guidance: SessionGuidance, sessionZone: Zone): Item[] {
  const easy = (steps: SessionGuidanceStep[], name: string): Item[] => steps.map(step => ({
    step, name: steps.length > 1 ? step.title : name, main: false, zone: stepZone(step, 2),
  }))
  return [
    ...easy(guidance.warmup, 'Échauffement'),
    // Une fin progressive est une étape à part, sans passer devant le bloc principal.
    ...guidance.main_set.map((step, index) => ({
      step, name: step.title, main: index === 0, zone: stepZone(step, sessionZone),
    })),
    ...easy(guidance.cooldown, 'Retour au calme'),
  ]
}

export function StepList({ guidance, zone, neutral = false, onWatch, title, afterWarmup }: {
  guidance: SessionGuidance
  zone: Zone
  /** Séance sans cardio : repères gris, sans couleur de zone. */
  neutral?: boolean
  onWatch: boolean
  /** Titre de la séance, rappelé en haut des panneaux. */
  title: string
  /** Gammes de fin d'échauffement. */
  afterWarmup?: ReactNode
}) {
  const [open, setOpen] = useState<Item | null>(null)
  const items = stepItems(guidance, zone)

  return (
    <>
      <ol className="space-y-1">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <StepRow item={item} neutral={neutral} onOpen={() => setOpen(item)} />
            {afterWarmup && index === guidance.warmup.length - 1 && <div className="pb-2 pl-[29px] pt-1 empty:hidden">{afterWarmup}</div>}
          </li>
        ))}
      </ol>
      {open && (
        <PagePanel eyebrow={title} title={open.name} onClose={() => setOpen(null)}>
          <StepPanel step={open.step} advice={open.main ? guidance.execution_advice : []} onWatch={onWatch} />
        </PagePanel>
      )}
    </>
  )
}

function StepRow({ item, neutral, onOpen }: { item: Item, neutral: boolean, onOpen: () => void }) {
  const { step, main } = item
  const reading = mainReading(step)
  // En relief, l'allure n'est pas un repère.
  const second = main && !(reading?.kind === 'heart_rate' && isHilly(step)) ? secondReading(step) : null
  const rows = step.intervals ?? []
  const single = rows.length === 1 && (step.interval_rounds ?? 1) === 1 ? rows[0] : null
  const chrono = repetitionTime(step)
  const shared = single ? null : splitRecovery(rows[0]?.recovery)?.how
  const notes = [
    single?.recovery ? `Récup. ${single.recovery}` : null,
    shared ? `Récup. ${shared}` : null,
    chrono ? `${chrono} par répétition` : null,
    step.cue ?? null,
    second ? `Repère : ${second.value} ${second.unit}` : null,
  ].filter((note): note is string => note !== null)

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={`flex w-full items-stretch gap-3 rounded-[14px] px-3 text-left transition ${main ? 'bg-[var(--oc-accent-soft)] py-3.5' : 'py-2.5 hover:bg-[var(--oc-surface-hover)]'}`}
    >
      <span aria-hidden="true" className="w-[5px] shrink-0 rounded-full" style={{ background: neutral ? NON_CARDIO_COLOR : zoneColor(item.zone) }} />
      <span className="min-w-0 flex-1 sm:grid sm:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,0.8fr)] sm:items-center sm:gap-x-4">
        <span className="flex justify-between gap-3 text-[14px] sm:block">
          <span className="font-semibold text-[var(--oc-text)] sm:block sm:text-[15px]">{item.name === single?.work ? 'Répétitions' : item.name}</span>
          {step.duration_minutes && <span className="shrink-0 text-[var(--oc-muted)]">{formatMinutes(step.duration_minutes)}</span>}
        </span>
        <span className="mt-0.5 block min-w-0 sm:mt-0">
          {rows.length > 0 && !single && <IntervalLines step={step} />}
          <span className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
            {single && <span className="text-[21px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">{single.work}</span>}
            {reading && <ReadingText reading={reading} main={main} />}
          </span>
        </span>
        {notes.length > 0 && (
          <span className="mt-1 block text-[14px] leading-[1.4] text-[var(--oc-muted)] sm:mt-0">
            {notes.map(note => <span key={note} className="block">{note}</span>)}
          </span>
        )}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 self-center text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

function ReadingText({ reading, main }: { reading: Reading, main: boolean }) {
  const effort = reading.kind === 'rpe'
  return (
    <span className={`whitespace-nowrap font-extrabold tabular-nums tracking-[-0.025em] ${main ? 'text-[21px] text-[var(--oc-accent)]' : 'text-[17px] text-[var(--oc-text)]'}`}>
      {effort && <span className="text-[14px] font-semibold tracking-normal">Effort </span>}
      {reading.value}
      <span className={`text-[14px] font-semibold tracking-normal ${main ? '' : 'text-[var(--oc-muted)]'}`}> {reading.unit}</span>
    </span>
  )
}

/** « 1 min en trottinant » → la durée sur chaque ligne, la façon de récupérer une seule fois. */
function splitRecovery(recovery: string | null | undefined): { time: string, how: string } | null {
  const match = /^(\d+ (?:min(?: \d\d)?|s)) (\D.*)$/.exec(recovery ?? '')
  return match ? { time: match[1], how: match[2] } : null
}

/** Pyramide, fartlek, circuit : une ligne par palier. */
function IntervalLines({ step }: { step: SessionGuidanceStep }) {
  const rounds = step.interval_rounds ?? 1
  return (
    <span className="mb-1.5 block space-y-0.5">
      {rounds > 1 && <span className="block text-[15px] font-bold text-[var(--oc-accent)]">{rounds} fois :</span>}
      {(step.intervals ?? []).map((row, index) => (
        <span key={index} className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[16px] font-bold text-[var(--oc-text)]">{row.work}</span>
          {row.recovery && <span className="text-[14px] text-[var(--oc-muted)]">récup. {splitRecovery(row.recovery)?.time ?? row.recovery}</span>}
        </span>
      ))}
    </span>
  )
}
