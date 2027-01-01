import type { ReactNode } from 'react'
import { Activity, ArrowRight, ChevronRight, Flag } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import type { CoachNote } from '../../../core/training/api'
import { openSessionPage } from '../sessionRoute'
import { AskCoachIa } from '../../coachIa/AskCoachIa'

const STATUS: Record<string, string> = {
  success: 'Réussie',
  partial: 'En partie',
  missed: 'À revoir',
}

const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']


// Une seule carte foncée par page : le verdict l'est sur la page d'une séance, pas sous une sortie déjà foncée.
const LOOK = {
  night: {
    box: 'oc-coach-note-night oc-night-glow oc-watermarked bg-[var(--oc-nav-bg)] text-white ring-1 ring-white/5',
    label: 'text-[var(--oc-night-text-4)]', summary: 'text-[var(--oc-night-text-2)]',
    good: 'bg-[rgba(169,188,255,0.18)] text-[var(--oc-night-accent-soft)]', watch: 'bg-[rgba(255,170,90,0.18)] text-[var(--oc-night-warm)]',
  },
  surface: {
    box: 'border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]',
    label: 'text-[var(--oc-muted)]', summary: 'text-[var(--oc-text-secondary)]',
    good: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]', watch: 'bg-[color-mix(in_srgb,var(--oc-warning)_14%,transparent)] text-[var(--oc-warning)]',
  },
}


/** Le mot du coach après la séance : verdict, à retenir, pour la suite. */
export function CoachNoteCard({ note, tone = 'night' }: { note: CoachNote, tone?: keyof typeof LOOK }) {
  const next = note.nextSession
  const look = LOOK[tone]
  return (
    <div className="space-y-3">
      <div className={`rounded-[14px] p-4 ${look.box}`}>
        {tone === 'night' && <NightWatermark motif="coach" />}
        <div className="flex items-center justify-between gap-3">
          <p className={`text-[13px] font-semibold ${look.label}`}>Débrief du coach</p>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
              note.status === 'success' ? look.good : look.watch
            }`}
          >
            {STATUS[note.status] ?? 'Séance faite'}
          </span>
        </div>
        <p className="mt-2 break-words text-[17px] font-bold leading-snug">{note.headline}</p>
        {note.summary && <p className={`mt-1 text-[14px] leading-5 ${look.summary}`}>{note.summary}</p>}
      </div>

      {(note.form || note.race) && (
        <div className="space-y-2.5 text-[13px] leading-5">
          {note.form && <Reading icon={<Activity size={15} aria-hidden="true" />} title="Ta forme" text={note.form} />}
          {note.race && <Reading icon={<Flag size={15} aria-hidden="true" />} title="Face à ta course" text={note.race} />}
        </div>
      )}

      {note.points.length > 0 && (
        <div className="text-[13px] leading-5">
          <p className="font-bold text-[var(--oc-text)]">À retenir</p>
          <ol className="mt-2 space-y-2">
            {note.points.map((point, index) => (
              <li key={point} className="flex items-start gap-2.5 text-[var(--oc-text-secondary)]">
                <span
                  aria-hidden="true"
                  className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">{point}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {(note.nextStep || next) && (
        <div className="rounded-[14px] bg-[var(--oc-accent-soft)] p-3 text-[13px] leading-5 text-[var(--oc-text)]">
          <div className="flex items-start gap-2">
            <ArrowRight size={15} className="mt-0.5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">Pour la suite</p>
              {note.nextStep && <p className="mt-0.5">{note.nextStep}</p>}
            </div>
          </div>
          {next && (
            <button
              type="button"
              disabled={!next.id}
              onClick={() => openSessionPage(next.id)}
              className="mt-2.5 flex w-full items-center gap-3 rounded-[12px] bg-[var(--oc-surface)] px-3 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-[var(--oc-muted)]">
                  Prochaine séance · {formatDay(next.date)}
                  {next.durationMinutes ? ` · ${formatDuration(next.durationMinutes)}` : ''}
                </span>
                <span className="block truncate font-semibold text-[var(--oc-text)]">{next.title}</span>
              </span>
              {next.id && <ChevronRight size={16} className="shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
      <AskCoachIa question="Explique-moi le débrief de cette séance : qu’est-ce que j’ai bien fait et que dois-je améliorer ?" />
    </div>
  )
}


function Reading({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 shrink-0 text-[var(--oc-accent)]">{icon}</span>
      <div className="min-w-0">
        <p className="font-bold text-[var(--oc-text)]">{title}</p>
        <p className="mt-0.5 text-[var(--oc-text-secondary)]">{text}</p>
      </div>
    </div>
  )
}


function formatDay(iso: string): string {
  const day = new Date(`${iso}T12:00:00`)
  return `${DAYS[day.getDay()]} ${day.getDate()}`
}


function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)} h ${String(rest).padStart(2, '0')}` : `${minutes / 60} h`
}
