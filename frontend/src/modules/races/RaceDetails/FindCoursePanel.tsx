/** Panneau « Trouver le parcours » d'une course sans GPX. */

import { ExternalLink, Upload } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'

import { courseSearchLinks, type CourseRace } from './courseSearch'
import { ErrorText } from '../../../components/ui/ErrorText'

export function FindCoursePanel({ race, busy, error, onImport, onClose }: {
  race: CourseRace
  busy: boolean
  error: string | null
  onImport: () => void
  onClose: () => void
}) {
  return (
    <PagePanel eyebrow={race.name} title="Trouver le parcours" onClose={onClose}>
      <h3 className="text-[15px] font-bold text-[var(--oc-text)]">1. Cherche la trace</h3>
      <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
        Le nom de ta course est déjà rempli. Certains sites demandent un compte gratuit pour télécharger.
      </p>
      <ul className="mt-3 space-y-2">
        {courseSearchLinks(race).map(link => (
          <li key={link.label}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-4 py-2.5 transition hover:bg-[var(--oc-surface-hover)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[var(--oc-text)]">{link.label}</span>
                <span className="block text-[13px] text-[var(--oc-muted)]">{link.hint}</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>

      <h3 className="mt-6 text-[15px] font-bold text-[var(--oc-text)]">2. Importe le fichier</h3>
      <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
        Télécharge le GPX, puis choisis-le ici. Si la distance ou le D+ ne correspond pas à ta course, un message te le dira.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={onImport}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white disabled:opacity-50"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Import…' : 'Choisir le fichier GPX'}
      </button>
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
      <p className="mt-5 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
        Le tracé d’une année passée suffit pour préparer la course. Compare-le au tracé officiel quand il est publié.
      </p>
    </PagePanel>
  )
}
