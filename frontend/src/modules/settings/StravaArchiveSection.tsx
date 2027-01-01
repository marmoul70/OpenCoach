/**
 * Réglages → Strava : import en lot de l'archive Strava ou de
 * n'importe quels fichiers ZIP (tous les .fit, .gpx, .tcx trouvés) et
 * de fichiers de sortie déposés tels quels. Le navigateur ouvre les
 * archives et envoie les sorties une par une (pas de limite de taille
 * d'envoi) ; une sortie déjà présente n'est jamais dupliquée.
 */

import { useRef } from 'react'

import { FileArchive, Square, Upload } from 'lucide-react'

import { DetailRow } from '../../components/ui/DetailPanel'
import { useStravaArchiveImport } from './StravaArchiveSection/useStravaArchiveImport'
import { ErrorText } from '../../components/ui/ErrorText'

const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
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
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Importer tes sorties en lot</h3>
        </div>
        <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
          Choisis un ou plusieurs fichiers ZIP : tous les fichiers .fit (et .gpx, .tcx) qu’ils
          contiennent sont extraits et importés, où qu’ils soient rangés. Tu peux aussi choisir
          directement des fichiers .fit. Pour tout ton historique Strava : sur strava.com,
          Paramètres → Mon compte → « Télécharger ou supprimer votre compte » → « Demander une
          archive ». Les sorties déjà présentes (COROS, Intervals.icu) ne sont pas dupliquées,
          et tu peux relancer l’import sans risque.
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept=".zip,.fit,.gpx,.tcx,.gz,application/zip"
          aria-label="Fichiers ZIP ou FIT"
          className="hidden"
          onChange={event => {
            void state.chooseFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <button
          type="button"
          className={SECONDARY}
          disabled={state.reading || state.running}
          onClick={() => input.current?.click()}
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {state.reading ? 'Lecture des fichiers…' : 'Choisir des fichiers ZIP ou FIT'}
        </button>
        {state.error && <ErrorText>{state.error}</ErrorText>}
      </div>

      {state.activities && total > 0 && (
        <div className={CARD}>
          <p className="text-[14px] font-semibold text-[var(--oc-text)]">
            {total} sortie{total > 1 ? 's' : ''} trouvée{total > 1 ? 's' : ''} dans{' '}
            {state.sources.length === 1 ? state.sources[0] : `${state.sources.length} fichiers`}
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
                <div className="h-full bg-[var(--oc-accent)] transition-[width] duration-300 ease-out" style={{ width: `${percent}%` }} />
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
            <DetailRow label="Sorties ignorées" hint={`${state.progress.failed.length} fichier${state.progress.failed.length > 1 ? 's' : ''}`} eyebrow="Import">
              <ul className="space-y-1.5 text-[14px] text-[var(--oc-text-secondary)] [overflow-wrap:anywhere]">
                {state.progress.failed.slice(0, 50).map((failure, index) => (
                  <li key={`${failure.fileName}-${index}`}>{failure.fileName} : {failure.message}</li>
                ))}
              </ul>
            </DetailRow>
          )}
        </div>
      )}
    </div>
  )
}
