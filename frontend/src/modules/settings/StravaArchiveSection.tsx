/**
 * Réglages → Archive Strava : importe tout l'historique d'un coup.
 * Le navigateur ouvre l'archive et envoie les sorties une par une
 * (pas de limite de taille d'envoi) ; une sortie déjà présente
 * (COROS, Intervals.icu, import précédent) n'est jamais dupliquée.
 */

import { useRef } from 'react'

import { FileArchive, Square, Upload } from 'lucide-react'

import { useStravaArchiveImport } from './StravaArchiveSection/useStravaArchiveImport'

const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const CARD = 'space-y-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'

export function StravaArchiveSection() {
  const input = useRef<HTMLInputElement>(null)
  const state = useStravaArchiveImport()
  const total = state.activities?.length ?? 0
  const percent = total ? Math.round((state.progress.done / total) * 100) : 0

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <div className="flex items-center gap-2">
          <FileArchive className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Importer tout ton historique Strava</h3>
        </div>
        <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
          Sur strava.com : Paramètres → Mon compte → « Télécharger ou supprimer votre compte » →
          « Demander une archive ». Strava t’envoie un lien vers un fichier ZIP : choisis-le ici.
          Les sorties déjà présentes (COROS, Intervals.icu) ne sont pas dupliquées, et tu peux
          relancer l’import sans risque.
        </p>
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip"
          aria-label="Archive Strava"
          className="hidden"
          onChange={event => void state.chooseArchive(event.target.files?.[0])}
        />
        <button
          type="button"
          className={SECONDARY}
          disabled={state.reading || state.running}
          onClick={() => input.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {state.reading ? 'Lecture de l’archive…' : 'Choisir l’archive (.zip)'}
        </button>
        {state.error && <p className="text-[13px] text-[var(--oc-danger)]">{state.error}</p>}
      </div>

      {state.activities && total > 0 && (
        <div className={CARD}>
          <p className="text-[14px] font-semibold text-[var(--oc-text)]">
            {total} sortie{total > 1 ? 's' : ''} trouvée{total > 1 ? 's' : ''} dans {state.archive?.name}
          </p>
          {(state.running || state.finished) && (
            <>
              <div
                className="h-2 overflow-hidden rounded-full bg-[var(--oc-accent-soft)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={state.progress.done}
                aria-label="Avancement de l’import"
              >
                <div className="h-full bg-[var(--oc-accent)] transition-all" style={{ width: `${percent}%` }} />
              </div>
              <p className="text-[13px] text-[var(--oc-muted)]">
                {state.progress.done} / {total} · {state.progress.created} importée{state.progress.created > 1 ? 's' : ''}
                {' · '}{state.progress.existing} déjà présente{state.progress.existing > 1 ? 's' : ''}
                {state.progress.failed.length > 0 && ` · ${state.progress.failed.length} ignorée${state.progress.failed.length > 1 ? 's' : ''}`}
              </p>
            </>
          )}
          {state.running && (
            <p className="text-[13px] text-[var(--oc-muted)]">Garde cette page ouverte pendant l’import.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {!state.running && (
              <button type="button" className={PRIMARY} onClick={() => void state.runImport()}>
                {state.finished ? 'Relancer l’import' : 'Importer'}
              </button>
            )}
            {state.running && (
              <button type="button" className={SECONDARY} onClick={state.stopImport}>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Arrêter
              </button>
            )}
          </div>
          {state.finished && state.progress.failed.length > 0 && (
            <details className="text-[13px] text-[var(--oc-muted)]">
              <summary className="cursor-pointer text-[var(--oc-text-secondary)]">Sorties ignorées</summary>
              <ul className="mt-1 space-y-0.5">
                {state.progress.failed.slice(0, 50).map((failure, index) => (
                  <li key={`${failure.fileName}-${index}`}>{failure.fileName} : {failure.message}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
