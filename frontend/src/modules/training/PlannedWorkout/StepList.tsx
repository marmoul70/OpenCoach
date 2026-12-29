/** Le déroulé d'une séance : une ligne courte par étape ; le détail s'ouvre dans un panneau. */

import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { NON_CARDIO_COLOR, zoneColor, type Zone } from '../../today/zones'
import { formatMinutes } from '../plan/weekLoad'
import type { SessionGuidance, SessionGuidanceStep } from '../sessionGuidanceApi'

import { StepPanel } from './StepPanel'
import { mainReading, repetitionTime, stepZone } from './targets'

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
  const [open, setOpen] = useState<number | null>(null)
  const items = stepItems(guidance, zone)
  const opened = open === null ? null : items[open]

  return (
    <>
      <ol className="divide-y divide-[var(--oc-border)]">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <StepRow item={item} neutral={neutral} onOpen={() => setOpen(index)} />
            {afterWarmup && index === guidance.warmup.length - 1 && <div className="pb-3 pl-4 empty:hidden">{afterWarmup}</div>}
          </li>
        ))}
      </ol>
      {opened && open !== null && (
        <PagePanel
          eyebrow={[`Étape ${open + 1} sur ${items.length}`, opened.step.duration_minutes ? formatMinutes(opened.step.duration_minutes) : null, title].filter(Boolean).join(' · ')}
          title={rowName(opened)}
          onClose={() => setOpen(null)}
        >
          <StepPanel step={opened.step} advice={opened.main ? guidance.execution_advice : []} onWatch={onWatch} />
        </PagePanel>
      )}
    </>
  )
}

function rowName(item: Item): string {
  const rows = item.step.intervals ?? []
  const single = rows.length === 1 && (item.step.interval_rounds ?? 1) === 1 ? rows[0] : null
  return item.name === single?.work ? 'Répétitions' : item.name
}

/** Ce que dit une ligne sous son nom : le travail, puis le repère, la récupération. */
function rowSummary(item: Item): string {
  const { step, main } = item
  const reading = mainReading(step)
  const rows = step.intervals ?? []
  const rounds = step.interval_rounds ?? 1
  const single = rows.length === 1 && rounds === 1 ? rows[0] : null
  const chrono = repetitionTime(step)
  const shared = splitRecovery(rows[0]?.recovery)
  const parts = [
    single && single.work !== item.name ? single.work : null,
    !single && rows.length > 1
      ? (main ? `${rounds > 1 ? `${rounds} × ` : ''}${rows.length} paliers` : `${rows.length} temps`)
      : null,
    reading ? `${reading.kind === 'rpe' ? 'effort ' : ''}${reading.value} ${reading.unit}` : null,
    single?.recovery ? `récup. ${splitRecovery(single.recovery)?.time ?? single.recovery}` : (!single && shared ? `récup. ${shared.time}` : null),
    chrono ? `${chrono} par répétition` : null,
  ].filter((part): part is string => Boolean(part))
  return parts.join(' · ') || step.cue || ''
}

function StepRow({ item, neutral, onOpen }: { item: Item, neutral: boolean, onOpen: () => void }) {
  const { step, main } = item
  const summary = rowSummary(item)
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 py-3 text-left transition-colors duration-150 hover:bg-[var(--oc-surface-hover)] sm:px-2"
    >
      <span aria-hidden="true" className="w-1 self-stretch shrink-0 rounded-full" style={{ background: neutral ? NON_CARDIO_COLOR : zoneColor(item.zone) }} />
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-semibold text-[var(--oc-text)] ${main ? 'sm:text-[16px]' : ''}`}>{rowName(item)}</span>
        {summary && <span className={`mt-0.5 block text-[14px] leading-[1.4] ${main ? 'font-semibold text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>{summary}</span>}
      </span>
      {step.duration_minutes && <span className="shrink-0 text-[14px] tabular-nums text-[var(--oc-text-secondary)]">{formatMinutes(step.duration_minutes)}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

/** « 1 min en trottinant » → la durée sur chaque ligne, la façon de récupérer une seule fois. */
function splitRecovery(recovery: string | null | undefined): { time: string, how: string } | null {
  const match = /^(\d+ (?:min(?: \d\d)?|s)) (\D.*)$/.exec(recovery ?? '')
  return match ? { time: match[1], how: match[2] } : null
}
