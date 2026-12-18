/** « Pourquoi cette décision ? » : une tuile par mesure ; une touche ouvre son explication. */

import { Activity, BatteryMedium, Gauge, HeartPulse, Moon, Star } from 'lucide-react'
import { useState } from 'react'

import { SidePanel } from '../../../components/ui/SidePanel'
import { openPath } from '../../widgets/openPath'
import type { CoachToday } from '../types'
import { greenCount, signalTiles, type SignalTile } from './signals'

const ICONS: Record<string, typeof Activity> = {
  coros_recovery: BatteryMedium, hrv: HeartPulse, resting_hr: Activity, sleep_duration: Moon, sleep_score: Star, training_load: Gauge,
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full text-[13px] font-bold ${ok ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]'}`}>
      {ok ? '✓' : '!'}
    </span>
  )
}

function Tile({ tile, onOpen }: { tile: SignalTile, onOpen: () => void }) {
  const Icon = ICONS[tile.key.split('-')[0]] ?? Activity
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${tile.label} : ${tile.value || tile.reason}${tile.ok ? '' : ', à surveiller'}`}
      className={`block min-w-0 rounded-[12px] border p-3 text-left transition hover:border-[var(--oc-border-strong)] ${tile.ok ? 'border-[var(--oc-border)] bg-[var(--oc-surface)]' : 'border-[color-mix(in_srgb,var(--oc-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--oc-warning-soft)_55%,var(--oc-surface))]'}`}
    >
      <span className="flex items-center justify-between text-[var(--oc-muted)]">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        <Mark ok={tile.ok} />
      </span>
      <span className="mt-2 block text-[13px] text-[var(--oc-muted)]">{tile.label}</span>
      {tile.value && <span className={`block text-[21px] font-extrabold tabular-nums tracking-[-0.03em] ${tile.ok ? 'text-[var(--oc-text)]' : 'text-[var(--oc-warning)]'}`}>{tile.value}</span>}
      {tile.detail && <span className="block text-[13px] leading-snug text-[var(--oc-muted)]">{tile.detail}</span>}
    </button>
  )
}

export function SignalsCard({ coach }: { coach: CoachToday }) {
  const [open, setOpen] = useState<SignalTile | null>(null)
  const tiles = signalTiles(coach.readiness.signals)
  const load = coach.recentLoadAssessment?.signals ?? []
  const recent = coach.recentLoad

  return (
    <section aria-label="Pourquoi cette décision ?" className="min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Pourquoi cette décision ?</h2>
        {tiles.length > 0 && <span className="text-[13px] text-[var(--oc-muted)]">{greenCount(tiles)}</span>}
      </div>
      {tiles.length > 0 ? (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tiles.map(tile => <Tile key={tile.key} tile={tile} onOpen={() => setOpen(tile)} />)}
        </div>
      ) : (
        <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">
          Aucun signal défavorable. {recent ? `Charge des 7 derniers jours : ${Math.round(recent.actualLoadTotal)}.` : 'Charge compatible avec le programme.'}
        </p>
      )}
      {load.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {load.map((signal, index) => (
            <li key={index} className="flex gap-2 rounded-[10px] bg-[var(--oc-warning-soft)] px-3 py-2 text-[14px] text-[var(--oc-text-secondary)]">
              <b className="text-[var(--oc-warning)]" aria-hidden="true">!</b>{signal.reason}
            </li>
          ))}
        </ul>
      )}
      {tiles.length > 0 && <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Touche une mesure pour savoir ce qu’en lit le coach.</p>}

      <SidePanel open={open !== null} title={open?.label ?? ''} eyebrow="Pourquoi cette décision ?" onClose={() => setOpen(null)}>
        {open && (
          <div className="space-y-4 text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">
            {open.value && (
              <p>
                <span className="block text-[32px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{open.value}</span>
                {open.detail && <span className="text-[14px] text-[var(--oc-muted)]">{open.detail}</span>}
              </p>
            )}
            <p className="flex gap-2"><Mark ok={open.ok} />{open.reason}</p>
            <p>{open.ok ? 'Cette mesure ne freine pas la séance du jour.' : 'Cette mesure pèse dans la décision : le coach la surveille.'}</p>
            <button type="button" onClick={() => { setOpen(null); openPath('/health') }} className="text-[15px] font-semibold text-[var(--oc-accent)] hover:underline">
              Voir l’évolution dans Forme
            </button>
          </div>
        )}
      </SidePanel>
    </section>
  )
}
